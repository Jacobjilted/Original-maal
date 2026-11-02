let memoryAuthToken: string | null = null;

try {
  memoryAuthToken = sessionStorage.getItem('verve_session_token');
} catch {
  memoryAuthToken = null;
}

export function setAuthToken(token: string | null): void {
  memoryAuthToken = token;
  try {
    if (token) {
      sessionStorage.setItem('verve_session_token', token);
    } else {
      sessionStorage.removeItem('verve_session_token');
    }
  } catch {
    // Ignore storage restriction in strict sandboxed frames
  }
}

export function getAuthToken(): string | null {
  return memoryAuthToken;
}

export async function apiFetch<T = any>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (memoryAuthToken) {
    headers.set('Authorization', `Bearer ${memoryAuthToken}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const response = await fetch(endpoint, {
    ...options,
    headers,
  });

  const contentType = response.headers.get('content-type') || '';
  const data = contentType.includes('application/json')
    ? await response.json()
    : await response.text();

  if (!response.ok) {
    const errMsg =
      typeof data === 'object' && data && 'error' in data
        ? String((data as any).error)
        : `Request failed (${response.status})`;
    throw new Error(errMsg);
  }

  return data as T;
}

export async function downloadAuthenticatedCsv(endpoint: string, filename: string): Promise<void> {
  const headers = new Headers();
  if (memoryAuthToken) {
    headers.set('Authorization', `Bearer ${memoryAuthToken}`);
  }
  const resp = await fetch(endpoint, { headers });
  if (!resp.ok) {
    throw new Error('Unable to export CSV report.');
  }
  const blob = await resp.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function formatMoney(amount: number, symbol = '$'): string {
  const num = Number.isFinite(amount) ? amount : 0;
  return `${symbol}${num.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function buildWhatsAppChatUrl(phoneDigits: string, message: string): string {
  const cleanPhone = (phoneDigits || '923155768121').replace(/[^0-9]/g, '');
  return `https://wa.me/${cleanPhone}?text=${encodeURIComponent(message)}`;
}

export const ORDER_STATUS_LABELS: Record<string, string> = {
  pending_payment: 'Pending Payment',
  confirmed: 'Confirmed',
  processing: 'Processing',
  packed: 'Packed',
  shipped: 'Shipped',
  out_for_delivery: 'Out for Delivery',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  refunded: 'Refunded',
};

export const TRACKING_MILESTONES = [
  { key: 'pending_payment', label: 'Order Placed' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'processing', label: 'Processing' },
  { key: 'packed', label: 'Packed' },
  { key: 'shipped', label: 'Shipped' },
  { key: 'out_for_delivery', label: 'Out for Delivery' },
  { key: 'delivered', label: 'Delivered' },
];
