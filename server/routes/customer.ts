import { Router } from 'express';
import multer from 'multer';
import { db, uploadBufferToStorage } from '../db/database.ts';
import { type AuthRequest, requireAuth } from '../middleware/auth.ts';
import { dispatchNotification } from '../services/integrations.ts';
import { generateTicketNumber, hashPassword, newId, safeJsonParse } from '../utils/security.ts';

export const customerRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 } });

customerRouter.use(requireAuth);

customerRouter.get('/overview', (req: AuthRequest, res) => {
  const userId = req.user!.id;
  const email = req.user!.email.toLowerCase();

  // Ensure any guest orders with matching email are linked to this authenticated customer
  db.prepare(`UPDATE orders SET user_id = ? WHERE lower(customer_email) = ? AND user_id IS NULL`).run(userId, email);

  const orders = db
    .prepare(`SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC`)
    .all(userId) as any[];

  const totalOrders = orders.length;
  const activeOrders = orders.filter((o) =>
    ['pending_payment', 'confirmed', 'processing', 'packed', 'shipped', 'out_for_delivery'].includes(o.status)
  ).length;
  const completedOrders = orders.filter((o) => o.status === 'delivered').length;
  const pendingPayments = orders.filter((o) => o.payment_status === 'pending' && o.status !== 'cancelled').length;
  const totalSpent = orders
    .filter((o) => o.status !== 'cancelled' && o.status !== 'refunded')
    .reduce((sum, o) => sum + Number(o.grand_total || 0), 0);

  const profileRow = db.prepare(`SELECT * FROM user_profiles WHERE user_id = ?`).get(userId) as any;

  res.json({
    stats: {
      totalOrders,
      activeOrders,
      completedOrders,
      pendingPayments,
      totalSpent: Math.round(totalSpent * 100) / 100,
    },
    recentOrders: orders.slice(0, 5).map((o) => ({
      id: o.id,
      orderNumber: o.order_number,
      status: o.status,
      paymentStatus: o.payment_status,
      paymentMethod: o.payment_method,
      grandTotal: Number(o.grand_total),
      currency: o.currency,
      createdAt: o.created_at,
    })),
    profile: profileRow
      ? {
          fullName: profileRow.full_name,
          email: req.user!.email,
          phone: req.user!.phone,
          defaultBillingAddress: safeJsonParse(profileRow.default_billing_address, {}),
          defaultShippingAddress: safeJsonParse(profileRow.default_shipping_address, {}),
        }
      : null,
  });
});

customerRouter.get('/orders', (req: AuthRequest, res) => {
  const orders = db
    .prepare(`SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC`)
    .all(req.user!.id) as any[];

  const enriched = orders.map((o) => {
    const items = db.prepare(`SELECT * FROM order_items WHERE order_id = ?`).all(o.id);
    const shipment = db.prepare(`SELECT * FROM shipments WHERE order_id = ?`).get(o.id) as any;
    return {
      id: o.id,
      orderNumber: o.order_number,
      status: o.status,
      paymentStatus: o.payment_status,
      paymentMethod: o.payment_method,
      subtotal: Number(o.subtotal),
      discountTotal: Number(o.discount_total),
      shippingFee: Number(o.shipping_fee),
      taxAmount: Number(o.tax_amount),
      grandTotal: Number(o.grand_total),
      currency: o.currency,
      createdAt: o.created_at,
      items,
      trackingNumber: shipment?.tracking_number || '',
      shippingProvider: shipment?.shipping_provider || o.shipping_method_name,
    };
  });

  res.json({ orders: enriched });
});

customerRouter.get('/orders/:orderNumber', (req: AuthRequest, res) => {
  const order = db
    .prepare(`SELECT * FROM orders WHERE upper(order_number) = ? AND user_id = ?`)
    .get(req.params.orderNumber.toUpperCase(), req.user!.id) as any;

  if (!order) {
    res.status(404).json({ error: 'Order not found in your account.' });
    return;
  }

  const items = db.prepare(`SELECT * FROM order_items WHERE order_id = ?`).all(order.id);
  const timeline = db
    .prepare(
      `SELECT id, status, note, created_at FROM order_status_history
       WHERE order_id = ? AND is_customer_visible = 1
       ORDER BY created_at ASC`
    )
    .all(order.id);
  const shipment = db.prepare(`SELECT * FROM shipments WHERE order_id = ?`).get(order.id) as any;
  const trackingEvents = shipment
    ? db.prepare(`SELECT * FROM tracking_events WHERE shipment_id = ? ORDER BY event_timestamp DESC`).all(shipment.id)
    : [];

  let remainingDays: number | null = null;
  if (
    shipment?.estimated_delivery_date &&
    !['delivered', 'cancelled', 'refunded'].includes(order.status)
  ) {
    const diffMs = new Date(shipment.estimated_delivery_date).getTime() - Date.now();
    remainingDays = Math.max(0, Math.ceil(diffMs / (86400 * 1000)));
  }

  res.json({
    order: {
      ...order,
      subtotal: Number(order.subtotal),
      discountTotal: Number(order.discount_total),
      shippingFee: Number(order.shipping_fee),
      taxAmount: Number(order.tax_amount),
      grandTotal: Number(order.grand_total),
      billingAddress: safeJsonParse(order.billing_address, {}),
      shippingAddress: safeJsonParse(order.shipping_address, {}),
    },
    items,
    timeline,
    shipment: shipment
      ? {
          shippingProvider: shipment.shipping_provider,
          trackingNumber: shipment.tracking_number,
          trackingUrl: shipment.tracking_url,
          dispatchedAt: shipment.dispatched_at,
          estimatedDeliveryDate: shipment.estimated_delivery_date,
          deliveredAt: shipment.delivered_at,
          remainingDays,
        }
      : null,
    trackingEvents,
  });
});

customerRouter.put('/profile', (req: AuthRequest, res) => {
  const fullName = String(req.body?.fullName || '').trim();
  const phone = String(req.body?.phone || '').trim();
  const billing = req.body?.defaultBillingAddress || {};
  const shipping = req.body?.defaultShippingAddress || {};
  const newPassword = String(req.body?.newPassword || '');

  db.prepare(`UPDATE users SET phone = ? WHERE id = ?`).run(phone, req.user!.id);
  if (newPassword && newPassword.length >= 6) {
    db.prepare(`UPDATE users SET password_hash = ? WHERE id = ?`).run(hashPassword(newPassword), req.user!.id);
  }

  db.prepare(
    `UPDATE user_profiles
     SET full_name = ?, default_billing_address = ?, default_shipping_address = ?, updated_at = datetime('now')
     WHERE user_id = ?`
  ).run(fullName, JSON.stringify(billing), JSON.stringify(shipping), req.user!.id);

  res.json({ message: 'Account profile saved.' });
});

// Customer Support Tickets (strictly scoped to authenticated user)
customerRouter.get('/tickets', (req: AuthRequest, res) => {
  const tickets = db
    .prepare(
      `SELECT * FROM customer_tickets
       WHERE user_id = ? OR lower(customer_email) = ?
       ORDER BY updated_at DESC`
    )
    .all(req.user!.id, req.user!.email.toLowerCase());
  res.json({ tickets });
});

customerRouter.post('/tickets', upload.single('attachment'), async (req: AuthRequest, res) => {
  try {
    const category = String(req.body?.category || 'order_issue').trim();
    const orderNumber = String(req.body?.orderNumber || '').trim().toUpperCase();
    const subject = String(req.body?.subject || '').trim();
    const message = String(req.body?.message || '').trim();

    if (!subject || !message) {
      res.status(400).json({ error: 'Subject and message are required.' });
      return;
    }

    const attachments: Array<{ name: string; url: string }> = [];
    if (req.file) {
      const uploaded = await uploadBufferToStorage(req.file.originalname, req.file.buffer, req.file.mimetype);
      attachments.push({ name: req.file.originalname, url: uploaded.fileUrl });
    }

    let orderId: string | null = null;
    if (orderNumber) {
      const ownOrder = db
        .prepare(`SELECT id FROM orders WHERE upper(order_number) = ? AND user_id = ?`)
        .get(orderNumber, req.user!.id) as { id: string } | undefined;
      orderId = ownOrder?.id || null;
    }

    const ticketId = newId();
    const ticketNumber = generateTicketNumber();

    db.prepare(
      `INSERT INTO customer_tickets (id, ticket_number, user_id, customer_email, customer_name, order_id, order_number, category, subject, status, priority)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', 'normal')`
    ).run(
      ticketId,
      ticketNumber,
      req.user!.id,
      req.user!.email,
      req.user!.fullName || req.user!.email,
      orderId,
      orderNumber,
      category,
      subject
    );

    db.prepare(
      `INSERT INTO ticket_messages (id, ticket_id, sender_user_id, sender_role, sender_name, message, attachments_json)
       VALUES (?, ?, ?, 'customer', ?, ?, ?)`
    ).run(
      newId(),
      ticketId,
      req.user!.id,
      req.user!.fullName || req.user!.email,
      message,
      JSON.stringify(attachments)
    );

    await dispatchNotification({
      audience: 'admin',
      type: 'new_ticket',
      title: `New Customer Ticket ${ticketNumber}`,
      body: `${req.user!.fullName || req.user!.email}: "${subject}"`,
      linkUrl: '/admin/support',
    });

    res.status(201).json({ ticketId, ticketNumber });
  } catch (err) {
    console.error('Create ticket error:', err);
    res.status(500).json({ error: 'Failed to submit support ticket.' });
  }
});

customerRouter.get('/tickets/:id', (req: AuthRequest, res) => {
  const ticket = db
    .prepare(`SELECT * FROM customer_tickets WHERE id = ? AND (user_id = ? OR lower(customer_email) = ?)`)
    .get(req.params.id, req.user!.id, req.user!.email.toLowerCase()) as any;

  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found.' });
    return;
  }

  const messages = db
    .prepare(`SELECT * FROM ticket_messages WHERE ticket_id = ? ORDER BY created_at ASC`)
    .all(ticket.id) as any[];

  res.json({
    ticket,
    messages: messages.map((m) => ({
      ...m,
      attachments: safeJsonParse<Array<{ name: string; url: string }>>(m.attachments_json, []),
    })),
  });
});

customerRouter.post('/tickets/:id/messages', upload.single('attachment'), async (req: AuthRequest, res) => {
  const ticket = db
    .prepare(`SELECT * FROM customer_tickets WHERE id = ? AND (user_id = ? OR lower(customer_email) = ?)`)
    .get(req.params.id, req.user!.id, req.user!.email.toLowerCase()) as any;

  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found.' });
    return;
  }

  const message = String(req.body?.message || '').trim();
  if (!message) {
    res.status(400).json({ error: 'Reply message cannot be empty.' });
    return;
  }

  const attachments: Array<{ name: string; url: string }> = [];
  if (req.file) {
    const uploaded = await uploadBufferToStorage(req.file.originalname, req.file.buffer, req.file.mimetype);
    attachments.push({ name: req.file.originalname, url: uploaded.fileUrl });
  }

  db.prepare(
    `INSERT INTO ticket_messages (id, ticket_id, sender_user_id, sender_role, sender_name, message, attachments_json)
     VALUES (?, ?, ?, 'customer', ?, ?, ?)`
  ).run(
    newId(),
    ticket.id,
    req.user!.id,
    req.user!.fullName || req.user!.email,
    message,
    JSON.stringify(attachments)
  );

  db.prepare(`UPDATE customer_tickets SET status = 'open', updated_at = datetime('now') WHERE id = ?`).run(ticket.id);

  await dispatchNotification({
    audience: 'admin',
    type: 'new_ticket',
    title: `Customer Replied on ${ticket.ticket_number}`,
    body: message.slice(0, 120),
    linkUrl: '/admin/support',
  });

  res.status(201).json({ message: 'Reply sent.' });
});

customerRouter.get('/notifications', (req: AuthRequest, res) => {
  const notifications = db
    .prepare(
      `SELECT * FROM notifications
       WHERE audience = 'customer' AND recipient_user_id = ?
       ORDER BY created_at DESC LIMIT 40`
    )
    .all(req.user!.id);
  res.json({ notifications });
});

customerRouter.patch('/notifications/:id/read', (req: AuthRequest, res) => {
  db.prepare(`UPDATE notifications SET is_read = 1 WHERE id = ? AND recipient_user_id = ?`).run(
    req.params.id,
    req.user!.id
  );
  res.json({ ok: true });
});
