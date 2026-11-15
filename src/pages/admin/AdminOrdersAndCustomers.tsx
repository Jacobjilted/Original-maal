import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  Printer,
  RefreshCcw,
  Search,
  Truck,
  UserCheck,
  UserX,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { apiFetch, downloadAuthenticatedCsv, formatMoney, ORDER_STATUS_LABELS } from '../../lib/api';

const ALL_ORDER_STATUSES = [
  'pending_payment',
  'confirmed',
  'processing',
  'packed',
  'shipped',
  'out_for_delivery',
  'delivered',
  'cancelled',
  'refunded',
];

// ============================================================================
// 1. ADMIN ORDER & SHIPMENT MANAGEMENT
// ============================================================================
export function AdminOrdersPage() {
  const { settings, notify } = useStore();
  const [orders, setOrders] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');

  // Order detail drawer
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [nextStatus, setNextStatus] = useState('');
  const [nextPaymentStatus, setNextPaymentStatus] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [isCustomerVisible, setIsCustomerVisible] = useState(true);

  // Shipment & tracking form
  const [shippingProvider, setShippingProvider] = useState('FedEx Priority');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [trackingUrl, setTrackingUrl] = useState('');
  const [estimatedDeliveryDate, setEstimatedDeliveryDate] = useState('');
  const [eventLabel, setEventLabel] = useState('');
  const [eventLocation, setEventLocation] = useState('');
  const [eventDescription, setEventDescription] = useState('');

  const loadOrders = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search) qs.set('search', search);
      if (statusFilter) qs.set('status', statusFilter);
      if (fromDate) qs.set('from', fromDate);
      if (toDate) qs.set('to', toDate);
      const res = await apiFetch(`/api/admin/orders?${qs.toString()}`);
      setOrders(res.orders || []);
    } catch (err: any) {
      notify(err.message || 'Unable to load orders', 'error');
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter, fromDate, toDate, notify]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const openOrderDetail = async (id: string) => {
    try {
      const res = await apiFetch(`/api/admin/orders/${id}`);
      setSelectedOrder(res);
      setNextStatus(res.order.status);
      setNextPaymentStatus(res.order.payment_status);
      setStatusNote('');
      setIsCustomerVisible(true);
      setShippingProvider(res.shipment?.shipping_provider || res.order.shipping_method_name || 'FedEx Priority');
      setTrackingNumber(res.shipment?.tracking_number || '');
      setTrackingUrl(res.shipment?.tracking_url || '');
      setEstimatedDeliveryDate(res.shipment?.estimated_delivery_date ? res.shipment.estimated_delivery_date.slice(0, 10) : '');
      setEventLabel('');
      setEventLocation('');
      setEventDescription('');
    } catch (err: any) {
      notify(err.message || 'Failed to inspect order', 'error');
    }
  };

  const handleUpdateStatus = async (overrideStatus?: string, overrideNote?: string) => {
    if (!selectedOrder) return;
    const targetStatus = overrideStatus || nextStatus;
    try {
      await apiFetch(`/api/admin/orders/${selectedOrder.order.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: targetStatus,
          paymentStatus: overrideStatus === 'refunded' ? 'refunded' : nextPaymentStatus,
          note: overrideNote || statusNote || undefined,
          isCustomerVisible,
        }),
      });
      notify(
        targetStatus === 'cancelled' || targetStatus === 'refunded'
          ? `Order marked ${targetStatus} & eligible inventory automatically restored`
          : `Order updated to ${ORDER_STATUS_LABELS[targetStatus] || targetStatus}`,
        'success'
      );
      await openOrderDetail(selectedOrder.order.id);
      await loadOrders();
    } catch (err: any) {
      notify(err.message || 'Failed to update order status', 'error');
    }
  };

  const handleSaveShipment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    try {
      await apiFetch(`/api/admin/orders/${selectedOrder.order.id}/shipment`, {
        method: 'POST',
        body: JSON.stringify({
          shippingProvider,
          trackingNumber,
          trackingUrl,
          estimatedDeliveryDate: estimatedDeliveryDate ? new Date(estimatedDeliveryDate).toISOString() : null,
          eventLabel,
          eventLocation,
          eventDescription,
        }),
      });
      notify('Shipment tracking & checkpoint synced with Customer Portal', 'success');
      await openOrderDetail(selectedOrder.order.id);
      await loadOrders();
    } catch (err: any) {
      notify(err.message || 'Failed to update shipment', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#132235]">Orders &amp; Fulfillment</h1>
          <p className="text-xs text-[#132235]/65 mt-0.5">
            9-stage order lifecycle, courier tracking checkpoints, printable invoices, and automatic stock restoration on cancel/refund.
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            downloadAuthenticatedCsv('/api/admin/orders/export.csv', 'original_maal_orders_report.csv').catch((e) =>
              notify(e.message, 'error')
            )
          }
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-xl transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5" />
          Export Order Report (CSV)
        </button>
      </div>

      {/* Search & Filters */}
      <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 shadow-xs">
        <div className="lg:col-span-2 relative">
          <Search className="w-4 h-4 text-[#1B6B99] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search Order #, customer, email, or phone..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-[#D6E6F2]/30 border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-xs bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
        >
          <option value="">All Statuses</option>
          {ALL_ORDER_STATUSES.map((st) => (
            <option key={st} value={st}>
              {ORDER_STATUS_LABELS[st]}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
          className="px-3 py-2 text-xs font-mono bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
        />
        <input
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
          className="px-3 py-2 text-xs font-mono bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
        />
      </div>

      {/* Orders Table */}
      <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-xs">
            <thead>
              <tr className="bg-[#D6E6F2]/45 border-b border-[#D6E6F2] text-[#132235]/75 text-left">
                <th className="p-3.5">Order #</th>
                <th className="p-3.5">Date</th>
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">Payment</th>
                <th className="p-3.5">Fulfillment Status</th>
                <th className="p-3.5 text-right">Grand Total</th>
                <th className="p-3.5 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D6E6F2]">
              {loading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-[#132235]/65">
                    Loading orders...
                  </td>
                </tr>
              ) : orders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-[#132235]/65">
                    No matching orders found.
                  </td>
                </tr>
              ) : (
                orders.map((o) => (
                  <tr key={o.id} className="hover:bg-[#D6E6F2]/25 transition-colors">
                    <td className="p-3.5 font-mono font-bold text-[#132235]">{o.order_number}</td>
                    <td className="p-3.5 font-mono text-[#132235]/65 tabular-nums">
                      {new Date(o.created_at).toLocaleDateString()}
                    </td>
                    <td className="p-3.5">
                      <p className="font-semibold text-[#132235]">{o.customer_name}</p>
                      <p className="text-[11px] text-[#132235]/65">
                        {o.customer_email} {o.customer_phone ? `· ${o.customer_phone}` : ''}
                      </p>
                    </td>
                    <td className="p-3.5">
                      <span className="uppercase font-mono text-[11px] text-[#132235]/75">{o.payment_method}</span>
                      <span className="mx-1 text-[#6EB8E1]">·</span>
                      <span
                        className={`font-semibold capitalize ${
                          o.payment_status === 'paid'
                            ? 'text-[#1B6B99]'
                            : o.payment_status === 'refunded'
                            ? 'text-rose-700'
                            : 'text-[#132235]/75'
                        }`}
                      >
                        {o.payment_status}
                      </span>
                    </td>
                    <td className="p-3.5 font-semibold text-[#1B6B99]">
                      {ORDER_STATUS_LABELS[o.status] || o.status}
                    </td>
                    <td className="p-3.5 text-right font-mono font-bold text-[#132235] tabular-nums">
                      {formatMoney(Number(o.grand_total), settings.currencySymbol)}
                    </td>
                    <td className="p-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => openOrderDetail(o.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-lg transition-colors cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        Manage
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Order Detail & Fulfillment Drawer */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 bg-[#132235]/50 backdrop-blur-xs flex justify-end">
          <div className="bg-[#FFFFFF] w-full max-w-4xl h-full overflow-y-auto p-4 sm:p-8 space-y-6 shadow-2xl">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#D6E6F2] no-print">
              <div>
                <p className="text-xs font-semibold text-[#1B6B99]">Order Fulfillment Inspector</p>
                <h2 className="font-mono text-xl font-bold text-[#132235]">
                  #{selectedOrder.order.order_number}
                </h2>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#D6E6F2] hover:bg-[#C8ABE6] text-[#132235] rounded-lg transition-colors cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Invoice
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOrder(null)}
                  className="p-2 text-[#132235]/60 hover:text-[#132235] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Customer & Address Summary */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 bg-[#D6E6F2]/40 border border-[#6EB8E1]/30 rounded-2xl p-4 text-xs">
              <div>
                <p className="font-bold text-[#132235] mb-1">Customer Contact</p>
                <p className="font-medium text-[#132235]">{selectedOrder.order.customer_name}</p>
                <p className="text-[#132235]/75">{selectedOrder.order.customer_email}</p>
                <p className="text-[#132235]/75">{selectedOrder.order.customer_phone}</p>
              </div>
              <div>
                <p className="font-bold text-[#132235] mb-1">Shipping Destination</p>
                <p className="text-[#132235]/85">{selectedOrder.order.shippingAddress?.line1}</p>
                <p className="text-[#132235]/85">
                  {selectedOrder.order.shippingAddress?.city}, {selectedOrder.order.shippingAddress?.state}{' '}
                  {selectedOrder.order.shippingAddress?.postalCode}
                </p>
                <p className="text-[#132235]/70">{selectedOrder.order.shippingAddress?.country}</p>
              </div>
              <div>
                <p className="font-bold text-[#132235] mb-1">Financial Summary</p>
                <p className="text-[#132235]/85">
                  Gateway: <strong className="uppercase">{selectedOrder.order.payment_method}</strong>
                </p>
                <p className="text-[#132235]/85">
                  Payment: <strong className="uppercase">{selectedOrder.order.payment_status}</strong>
                </p>
                <p className="text-[#132235]/85">
                  Stock Restored: <strong>{selectedOrder.order.stock_restored ? 'Yes' : 'No'}</strong>
                </p>
              </div>
            </div>

            {/* Purchased Items */}
            <div className="border border-[#D6E6F2] rounded-2xl p-4 sm:p-5 space-y-4">
              <h3 className="font-display text-sm font-bold text-[#132235]">Purchased Line Items</h3>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-xs">
                  <thead>
                    <tr className="border-b border-[#D6E6F2] text-[#132235]/65 text-left">
                      <th className="pb-2">Product</th>
                      <th className="pb-2">SKU</th>
                      <th className="pb-2 text-right">Qty</th>
                      <th className="pb-2 text-right">Unit</th>
                      <th className="pb-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#D6E6F2]">
                    {selectedOrder.items.map((it: any) => (
                      <tr key={it.id}>
                        <td className="py-2.5 pr-3">
                          <span className="font-semibold text-[#132235]">{it.product_title}</span>
                          {it.variation_label && <span className="block text-[#132235]/65">{it.variation_label}</span>}
                        </td>
                        <td className="py-2.5 font-mono text-[#132235]/65">{it.sku}</td>
                        <td className="py-2.5 text-right font-mono tabular-nums">{it.quantity}</td>
                        <td className="py-2.5 text-right font-mono tabular-nums">
                          {formatMoney(Number(it.unit_price), settings.currencySymbol)}
                        </td>
                        <td className="py-2.5 text-right font-mono font-semibold tabular-nums">
                          {formatMoney(Number(it.line_total), settings.currencySymbol)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-end pt-2 border-t border-[#D6E6F2] text-sm font-bold text-[#132235] font-mono tabular-nums">
                Grand Total: {formatMoney(Number(selectedOrder.order.grand_total), settings.currencySymbol)}
              </div>
            </div>

            {/* Status & Refund Controls + Shipment Tracking Controls */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 no-print">
              <div className="border border-[#D6E6F2] rounded-2xl p-4 sm:p-5 space-y-3.5">
                <h3 className="font-display text-sm font-bold text-[#132235]">Update Lifecycle &amp; Notes</h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-[#132235]/75 mb-1">Order Status</label>
                    <select
                      value={nextStatus}
                      onChange={(e) => setNextStatus(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-[#D6E6F2] rounded-xl bg-[#FFFFFF] focus:outline-none focus:border-[#6EB8E1]"
                    >
                      {ALL_ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {ORDER_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[#132235]/75 mb-1">Payment Status</label>
                    <select
                      value={nextPaymentStatus}
                      onChange={(e) => setNextPaymentStatus(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-[#D6E6F2] rounded-xl bg-[#FFFFFF] focus:outline-none focus:border-[#6EB8E1]"
                    >
                      <option value="pending">Pending</option>
                      <option value="paid">Paid</option>
                      <option value="failed">Failed</option>
                      <option value="refunded">Refunded</option>
                    </select>
                  </div>
                </div>

                <textarea
                  rows={2}
                  value={statusNote}
                  onChange={(e) => setStatusNote(e.target.value)}
                  placeholder="Add customer-visible status note or internal staff remark..."
                  className="w-full px-3 py-2 text-xs border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                />

                <label className="inline-flex items-center gap-2 text-xs text-[#132235]">
                  <input
                    type="checkbox"
                    checked={isCustomerVisible}
                    onChange={(e) => setIsCustomerVisible(e.target.checked)}
                    className="accent-[#6EB8E1]"
                  />
                  Visible to customer on tracking timeline &amp; notify via Portal
                </label>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleUpdateStatus()}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-xl transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Save Status Update
                  </button>

                  {selectedOrder.order.status !== 'refunded' && selectedOrder.order.status !== 'cancelled' && (
                    <button
                      type="button"
                      onClick={() =>
                        handleUpdateStatus('refunded', 'Full refund processed by admin; inventory restocked.')
                      }
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold border border-[#C8ABE6] bg-[#C8ABE6]/20 text-[#132235] hover:bg-[#C8ABE6]/45 rounded-xl transition-colors cursor-pointer"
                    >
                      <RefreshCcw className="w-3.5 h-3.5" />
                      Issue Refund &amp; Restock
                    </button>
                  )}
                </div>
              </div>

              {/* Courier Shipment & Live Tracking Checkpoint Logger */}
              <form onSubmit={handleSaveShipment} className="border border-[#D6E6F2] rounded-2xl p-4 sm:p-5 space-y-3">
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[#1B6B99]" />
                  <h3 className="font-display text-sm font-bold text-[#132235]">Shipment &amp; Carrier Tracking</h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={shippingProvider}
                    onChange={(e) => setShippingProvider(e.target.value)}
                    placeholder="Carrier (FedEx, DHL)"
                    className="px-3 py-2 text-xs border border-[#D6E6F2] rounded-lg focus:outline-none focus:border-[#6EB8E1]"
                  />
                  <input
                    type="text"
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="Tracking Number"
                    className="px-3 py-2 text-xs font-mono border border-[#D6E6F2] rounded-lg focus:outline-none focus:border-[#6EB8E1]"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="url"
                    value={trackingUrl}
                    onChange={(e) => setTrackingUrl(e.target.value)}
                    placeholder="Carrier Tracking URL (optional)"
                    className="px-3 py-2 text-xs border border-[#D6E6F2] rounded-lg focus:outline-none focus:border-[#6EB8E1]"
                  />
                  <input
                    type="date"
                    value={estimatedDeliveryDate}
                    onChange={(e) => setEstimatedDeliveryDate(e.target.value)}
                    className="px-3 py-2 text-xs font-mono border border-[#D6E6F2] rounded-lg focus:outline-none focus:border-[#6EB8E1]"
                  />
                </div>

                <div className="pt-2 border-t border-[#D6E6F2] space-y-2">
                  <p className="text-[11px] font-semibold text-[#132235]/65">Append Carrier Scan Checkpoint (Optional)</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={eventLabel}
                      onChange={(e) => setEventLabel(e.target.value)}
                      placeholder="Scan (e.g. Departed Hub)"
                      className="px-3 py-1.5 text-xs border border-[#D6E6F2] rounded-lg focus:outline-none focus:border-[#6EB8E1]"
                    />
                    <input
                      type="text"
                      value={eventLocation}
                      onChange={(e) => setEventLocation(e.target.value)}
                      placeholder="City / Hub"
                      className="px-3 py-1.5 text-xs border border-[#D6E6F2] rounded-lg focus:outline-none focus:border-[#6EB8E1]"
                    />
                  </div>
                  <input
                    type="text"
                    value={eventDescription}
                    onChange={(e) => setEventDescription(e.target.value)}
                    placeholder="Scan detail description..."
                    className="w-full px-3 py-1.5 text-xs border border-[#D6E6F2] rounded-lg focus:outline-none focus:border-[#6EB8E1]"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2 text-xs font-bold bg-[#C8ABE6] hover:bg-[#6EB8E1] text-[#132235] rounded-xl transition-colors cursor-pointer"
                >
                  Save Tracking &amp; Push Checkpoint
                </button>
              </form>
            </div>

            {/* Complete Order Activity Timeline */}
            <div className="border border-[#D6E6F2] rounded-2xl p-5 space-y-3 no-print">
              <h3 className="font-display text-sm font-bold text-[#132235]">Complete Order Activity Log</h3>
              <div className="space-y-2.5 text-xs">
                {selectedOrder.timeline.map((ev: any) => (
                  <div key={ev.id} className="flex flex-wrap items-start justify-between gap-1 sm:gap-4 py-1.5 border-b border-[#D6E6F2] last:border-0">
                    <div>
                      <span className="font-semibold text-[#132235]">
                        {ORDER_STATUS_LABELS[ev.status] || ev.status}
                      </span>
                      {!ev.is_customer_visible && (
                        <span className="ml-2 text-[10px] font-semibold text-[#1B6B99]">(Internal Staff Note)</span>
                      )}
                      <p className="text-[#132235]/75 mt-0.5">{ev.note}</p>
                    </div>
                    <span className="font-mono text-[11px] text-[#132235]/55 tabular-nums shrink-0">
                      {new Date(ev.created_at).toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 2. CUSTOMER MANAGEMENT (CRM)
// ============================================================================
export function AdminCustomersPage() {
  const { settings, notify } = useStore();
  const [customers, setCustomers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [selectedDetail, setSelectedDetail] = useState<any>(null);
  const [internalNotes, setInternalNotes] = useState('');

  const loadCustomers = useCallback(async () => {
    try {
      const res = await apiFetch('/api/admin/customers');
      setCustomers(res.customers || []);
    } catch (err: any) {
      notify(err.message || 'Unable to load customers', 'error');
    }
  }, [notify]);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  const inspectCustomer = async (id: string) => {
    const res = await apiFetch(`/api/admin/customers/${id}`);
    setSelectedDetail(res);
    setInternalNotes(res.customer.internal_notes || '');
  };

  const handleSaveCustomerCrm = async (nextStatus?: string) => {
    if (!selectedDetail) return;
    try {
      await apiFetch(`/api/admin/customers/${selectedDetail.customer.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: nextStatus || selectedDetail.customer.status,
          internalNotes,
        }),
      });
      notify('Customer CRM record updated', 'success');
      await inspectCustomer(selectedDetail.customer.id);
      await loadCustomers();
    } catch (err: any) {
      notify(err.message || 'Failed to update customer', 'error');
    }
  };

  const filtered = customers.filter(
    (c) =>
      c.email.toLowerCase().includes(search.toLowerCase()) ||
      c.full_name.toLowerCase().includes(search.toLowerCase()) ||
      (c.phone || '').includes(search)
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#132235]">Customers &amp; CRM</h1>
        <p className="text-xs text-[#132235]/65 mt-0.5">
          Inspect registered customer profiles, purchase history, outstanding shipments, account status, and internal CRM notes.
        </p>
      </div>

      <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 shadow-xs">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[#1B6B99] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by customer name, email, or phone..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-[#D6E6F2]/30 border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
          />
        </div>
      </div>

      <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] text-xs">
            <thead>
              <tr className="bg-[#D6E6F2]/45 border-b border-[#D6E6F2] text-[#132235]/75 text-left">
                <th className="p-3.5">Customer</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Orders</th>
                <th className="p-3.5 text-right">Active / Open</th>
                <th className="p-3.5 text-right">Lifetime Spend</th>
                <th className="p-3.5 text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D6E6F2]">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-[#D6E6F2]/25 transition-colors">
                  <td className="p-3.5">
                    <p className="font-semibold text-[#132235]">{c.full_name || 'Guest-Created Account'}</p>
                    <p className="text-[11px] text-[#132235]/65">
                      {c.email} {c.phone ? `· ${c.phone}` : ''}
                    </p>
                  </td>
                  <td className="p-3.5 capitalize font-semibold">
                    <span
                      className={
                        c.status === 'active'
                          ? 'text-[#1B6B99]'
                          : c.status === 'suspended'
                          ? 'text-rose-700'
                          : 'text-[#132235]/75'
                      }
                    >
                      {c.status.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="p-3.5 text-right font-mono tabular-nums">{c.total_orders}</td>
                  <td className="p-3.5 text-right font-mono tabular-nums">{c.outstanding_orders}</td>
                  <td className="p-3.5 text-right font-mono font-bold tabular-nums">
                    {formatMoney(Number(c.total_spent), settings.currencySymbol)}
                  </td>
                  <td className="p-3.5 text-right">
                    <button
                      type="button"
                      onClick={() => inspectCustomer(c.id)}
                      className="px-3 py-1.5 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-lg transition-colors cursor-pointer"
                    >
                      CRM Profile
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customer Detail Drawer */}
      {selectedDetail && (
        <div className="fixed inset-0 z-50 bg-[#132235]/50 backdrop-blur-xs flex justify-end">
          <div className="bg-[#FFFFFF] w-full max-w-2xl h-full overflow-y-auto p-4 sm:p-8 space-y-6 shadow-2xl">
            <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#D6E6F2]">
              <div className="min-w-0">
                <h2 className="font-display text-xl font-bold text-[#132235] truncate">
                  {selectedDetail.customer.full_name || selectedDetail.customer.email}
                </h2>
                <p className="text-xs text-[#132235]/65 truncate">{selectedDetail.customer.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="p-2 text-[#132235]/60 hover:text-[#132235] cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 bg-[#D6E6F2]/40 border border-[#6EB8E1]/30 rounded-xl p-4 text-xs">
              <div>
                <p className="font-semibold text-[#132235]">
                  Account Status: <span className="capitalize">{selectedDetail.customer.status}</span>
                </p>
                <p className="text-[#132235]/65 mt-0.5">
                  Joined {new Date(selectedDetail.customer.created_at).toLocaleDateString()}
                </p>
              </div>
              {selectedDetail.customer.status === 'suspended' ? (
                <button
                  type="button"
                  onClick={() => handleSaveCustomerCrm('active')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-lg transition-colors cursor-pointer"
                >
                  <UserCheck className="w-3.5 h-3.5" />
                  Reactivate Account
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSaveCustomerCrm('suspended')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 font-semibold border border-[#C8ABE6] bg-[#C8ABE6]/20 text-[#132235] hover:bg-[#C8ABE6]/45 rounded-lg transition-colors cursor-pointer"
                >
                  <UserX className="w-3.5 h-3.5" />
                  Deactivate Account
                </button>
              )}
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-[#132235]">Internal Staff CRM Notes</label>
              <textarea
                rows={3}
                value={internalNotes}
                onChange={(e) => setInternalNotes(e.target.value)}
                placeholder="Private notes regarding VIP preferences, sizing, or delivery instructions..."
                className="w-full px-3.5 py-2 text-xs border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
              />
              <button
                type="button"
                onClick={() => handleSaveCustomerCrm()}
                className="px-4 py-2 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-lg transition-colors cursor-pointer"
              >
                Save Internal Notes
              </button>
            </div>

            <div className="space-y-3 pt-3 border-t border-[#D6E6F2]">
              <h3 className="text-xs font-bold text-[#132235]">
                Purchase History ({selectedDetail.orders.length})
              </h3>
              {selectedDetail.orders.length === 0 ? (
                <p className="text-xs text-[#132235]/65">No orders placed yet.</p>
              ) : (
                <div className="divide-y divide-[#D6E6F2] text-xs">
                  {selectedDetail.orders.map((o: any) => (
                    <div key={o.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-mono font-bold text-[#132235]">{o.order_number}</span>
                        <span className="text-[#6EB8E1] mx-1.5">·</span>
                        <span className="text-[#132235]/75">{ORDER_STATUS_LABELS[o.status] || o.status}</span>
                      </div>
                      <span className="font-mono font-semibold tabular-nums">
                        {formatMoney(Number(o.grand_total), settings.currencySymbol)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
