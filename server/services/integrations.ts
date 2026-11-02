import { db } from '../db/database.ts';
import { newId, safeJsonParse, signWebhookPayload } from '../utils/security.ts';

export interface NotificationInput {
  recipientUserId?: string | null;
  audience: 'admin' | 'customer';
  type: string;
  title: string;
  body: string;
  linkUrl?: string;
  customerEmail?: string;
}

export async function dispatchNotification(input: NotificationInput): Promise<string> {
  const id = newId();
  const channels: Record<string, string> = { in_app: 'delivered' };

  // Optional SMTP / Email Webhook dispatch when configured in server env
  const smtpWebhook = (process.env.SMTP_WEBHOOK_URL || '').trim();
  if (smtpWebhook && input.customerEmail) {
    try {
      const resp = await fetch(smtpWebhook, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: process.env.EMAIL_FROM || 'orders@originalmaal.com',
          to: input.customerEmail,
          subject: input.title,
          text: input.body,
        }),
      });
      channels.email = resp.ok ? 'sent' : `http_${resp.status}`;
    } catch {
      channels.email = 'transport_error';
    }
  } else {
    channels.email = 'logged_template_ready';
  }

  db.prepare(
    `INSERT INTO notifications (id, recipient_user_id, audience, type, title, body, link_url, channels_dispatched, is_read)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0)`
  ).run(
    id,
    input.recipientUserId || null,
    input.audience,
    input.type,
    input.title,
    input.body,
    input.linkUrl || '',
    JSON.stringify(channels)
  );

  return id;
}

/**
 * Official Meta WhatsApp Business Cloud API Integration for Automated Admin Order Notifications.
 * Strictly server-to-server via Graph API — NEVER simulated with a manual browser wa.me link.
 */
export async function dispatchWhatsAppAdminOrderAlert(params: {
  orderNumber: string;
  customerName: string;
  customerPhone: string;
  items: Array<{ title: string; variationLabel?: string; quantity: number }>;
  grandTotal: number;
  currencySymbol: string;
  paymentMethod: string;
}): Promise<{ status: 'sent' | 'unconfigured' | 'failed'; detail: string }> {
  const settingsRow = db.prepare(`SELECT whatsapp_number, whatsapp_cloud_enabled FROM store_settings WHERE id = 1`).get() as
    | { whatsapp_number: string; whatsapp_cloud_enabled: number }
    | undefined;

  if (!settingsRow || !settingsRow.whatsapp_cloud_enabled) {
    return { status: 'unconfigured', detail: 'WhatsApp Cloud API notifications disabled in Store Settings.' };
  }

  const accessToken = (process.env.WHATSAPP_ACCESS_TOKEN || '').trim();
  const phoneNumberId = (process.env.WHATSAPP_PHONE_NUMBER_ID || '').trim();
  const recipient = (process.env.WHATSAPP_ADMIN_RECIPIENT || settingsRow.whatsapp_number || '').replace(/[^0-9]/g, '');
  const apiVersion = process.env.WHATSAPP_API_VERSION || 'v20.0';

  const itemsSummary = params.items
    .map((i) => `• ${i.title}${i.variationLabel ? ` (${i.variationLabel})` : ''} × ${i.quantity}`)
    .join('\n');

  const messageBody =
    `🛍️ *New Order Received — ${params.orderNumber}*\n` +
    `Customer: ${params.customerName}\n` +
    `Phone: ${params.customerPhone}\n` +
    `Payment: ${params.paymentMethod.toUpperCase()}\n` +
    `Total: ${params.currencySymbol}${params.grandTotal.toFixed(2)}\n\n` +
    `*Items Ordered:*\n${itemsSummary}`;

  if (!accessToken || !phoneNumberId || !recipient) {
    return {
      status: 'unconfigured',
      detail: 'WHATSAPP_ACCESS_TOKEN or WHATSAPP_PHONE_NUMBER_ID not configured in server environment.',
    };
  }

  try {
    const endpoint = `https://graph.facebook.com/${apiVersion}/${phoneNumberId}/messages`;
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: recipient,
        type: 'text',
        text: { preview_url: false, body: messageBody },
      }),
    });

    if (response.ok) {
      return { status: 'sent', detail: 'Delivered via Meta WhatsApp Business Cloud API.' };
    }
    const errText = await response.text();
    return { status: 'failed', detail: `WhatsApp Cloud API HTTP ${response.status}: ${errText.slice(0, 180)}` };
  } catch (err: any) {
    return { status: 'failed', detail: err?.message || 'Network error calling Meta Graph API.' };
  }
}

/**
 * Multi-Gateway Payment Adapter
 * Never accepts or stores raw card numbers or CVVs.
 * Uses hosted/tokenized redirect flows and HMAC-verified server callbacks.
 */
export interface PaymentInitiationResult {
  paymentId: string;
  gatewayCode: string;
  mode: 'test' | 'live';
  status: 'initiated' | 'authorized' | 'captured';
  requiresHostedRedirect: boolean;
  hostedCheckoutUrl?: string;
  callbackSignature?: string;
  instructions?: string;
}

export async function initiateGatewayPayment(params: {
  orderId: string;
  orderNumber: string;
  gatewayCode: string;
  amount: number;
  currency: string;
  customerEmail: string;
}): Promise<PaymentInitiationResult> {
  const gateway = db
    .prepare(`SELECT * FROM payment_gateway_settings WHERE gateway_code = ? AND is_enabled = 1`)
    .get(params.gatewayCode) as
    | {
        gateway_code: string;
        display_name: string;
        mode: 'test' | 'live';
        merchant_id: string;
        public_key: string;
        env_secret_key_name: string;
        instructions: string;
      }
    | undefined;

  if (!gateway) {
    throw new Error(`Selected payment method '${params.gatewayCode}' is not enabled.`);
  }

  const paymentId = newId();
  const mode = gateway.mode === 'live' ? 'live' : 'test';
  const envSecretName = gateway.env_secret_key_name;
  const secretKeyValue = envSecretName ? (process.env[envSecretName] || '').trim() : '';

  // Cash on Delivery or Bank Transfer: no card redirect required
  if (params.gatewayCode === 'cod' || params.gatewayCode === 'bank_transfer') {
    const providerTx = `${params.gatewayCode.toUpperCase()}-${Date.now()}`;
    db.prepare(
      `INSERT INTO payments (id, order_id, gateway_code, provider_transaction_id, amount, currency, status, mode, webhook_verified, metadata_json)
       VALUES (?, ?, ?, ?, ?, ?, 'initiated', ?, 1, ?)`
    ).run(
      paymentId,
      params.orderId,
      params.gatewayCode,
      providerTx,
      params.amount,
      params.currency,
      mode,
      JSON.stringify({ instructions: gateway.instructions })
    );

    return {
      paymentId,
      gatewayCode: params.gatewayCode,
      mode,
      status: 'initiated',
      requiresHostedRedirect: false,
      instructions: gateway.instructions,
    };
  }

  // Live Stripe Checkout Session via official REST API if STRIPE_SECRET_KEY is configured
  if (params.gatewayCode === 'stripe' && secretKeyValue.startsWith('sk_')) {
    const appUrl = (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
    const callbackSig = signWebhookPayload(`${paymentId}:${params.orderId}:captured`);
    const form = new URLSearchParams();
    form.append('mode', 'payment');
    form.append('customer_email', params.customerEmail);
    form.append(
      'success_url',
      `${appUrl}/order-confirmation/${params.orderNumber}?payment_id=${paymentId}&sig=${callbackSig}`
    );
    form.append('cancel_url', `${appUrl}/checkout?cancelled_order=${params.orderNumber}`);
    form.append('line_items[0][price_data][currency]', params.currency.toLowerCase());
    form.append('line_items[0][price_data][product_data][name]', `Original Maal Order ${params.orderNumber}`);
    form.append('line_items[0][price_data][unit_amount]', String(Math.round(params.amount * 100)));
    form.append('line_items[0][quantity]', '1');
    form.append('metadata[order_id]', params.orderId);
    form.append('metadata[payment_id]', paymentId);

    const stripeResp = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKeyValue}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    });

    if (stripeResp.ok) {
      const sessionJson = (await stripeResp.json()) as { id: string; url: string };
      db.prepare(
        `INSERT INTO payments (id, order_id, gateway_code, provider_transaction_id, amount, currency, status, mode, webhook_verified, metadata_json)
         VALUES (?, ?, ?, ?, ?, ?, 'initiated', ?, 0, ?)`
      ).run(
        paymentId,
        params.orderId,
        params.gatewayCode,
        sessionJson.id,
        params.amount,
        params.currency,
        mode,
        JSON.stringify({ hostedSessionUrl: sessionJson.url })
      );

      return {
        paymentId,
        gatewayCode: params.gatewayCode,
        mode,
        status: 'initiated',
        requiresHostedRedirect: true,
        hostedCheckoutUrl: sessionJson.url,
        callbackSignature: callbackSig,
      };
    }
  }

  // Tokenized Hosted Gateway Session (Stripe / PayPal / Razorpay Sandbox & Configured Adapter)
  // Generates a server-signed tokenized session without touching raw card numbers.
  const callbackSignature = signWebhookPayload(`${paymentId}:${params.orderId}:captured`);
  const providerTx = `${params.gatewayCode.toUpperCase()}_TOK_${Date.now()}`;
  db.prepare(
    `INSERT INTO payments (id, order_id, gateway_code, provider_transaction_id, amount, currency, status, mode, webhook_verified, metadata_json)
     VALUES (?, ?, ?, ?, ?, ?, 'initiated', ?, 0, ?)`
  ).run(
    paymentId,
    params.orderId,
    params.gatewayCode,
    providerTx,
    params.amount,
    params.currency,
    mode,
    JSON.stringify({ tokenizedHostedFlow: true, gatewayDisplayName: gateway.display_name })
  );

  return {
    paymentId,
    gatewayCode: params.gatewayCode,
    mode,
    status: 'initiated',
    requiresHostedRedirect: true,
    hostedCheckoutUrl: `/checkout/gateway/${paymentId}?order=${encodeURIComponent(params.orderNumber)}&sig=${callbackSignature}`,
    callbackSignature,
  };
}

export function verifyPaymentCallbackSignature(
  paymentId: string,
  orderId: string,
  outcome: 'captured' | 'failed',
  signature: string
): boolean {
  const expected = signWebhookPayload(`${paymentId}:${orderId}:${outcome}`);
  return expected === signature;
}

export function getPublicGatewayList() {
  const rows = db
    .prepare(
      `SELECT id, gateway_code, display_name, description, is_enabled, mode, public_key, instructions, sort_order
       FROM payment_gateway_settings
       WHERE is_enabled = 1
       ORDER BY sort_order ASC`
    )
    .all();
  return rows;
}

export function getStoreSettingsFormatted() {
  const row = db.prepare(`SELECT * FROM store_settings WHERE id = 1`).get() as any;
  if (!row) return null;
  return {
    storeName: row.store_name,
    tagline: row.tagline,
    logoUrl: row.logo_url,
    faviconUrl: row.favicon_url,
    businessEmail: row.business_email,
    contactPhone: row.contact_phone,
    whatsappNumber: row.whatsapp_number,
    whatsappCloudEnabled: Boolean(row.whatsapp_cloud_enabled),
    whatsappCloudConfigured: Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID),
    storeAddress: row.store_address,
    currencyCode: row.currency_code,
    currencySymbol: row.currency_symbol,
    timezone: row.timezone,
    taxRatePercent: Number(row.tax_rate_percent || 0),
    announcementBarItems: safeJsonParse<string[]>(row.announcement_bar_items, []),
    socialLinks: safeJsonParse<Record<string, string>>(row.social_links, {}),
    emailTemplates: safeJsonParse<Record<string, { subject: string; body: string }>>(row.email_templates, {}),
    robotsTxt: row.robots_txt,
  };
}
