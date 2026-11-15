import React, { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  Check,
  Clock,
  FileText,
  LifeBuoy,
  LogOut,
  Package,
  Paperclip,
  Printer,
  Send,
  Settings,
  ShoppingBag,
  Truck,
  User,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiFetch, formatMoney, ORDER_STATUS_LABELS } from '../lib/api';
import { BrandLogo, OrderTrackingTimeline, SEOHead } from '../components/SEOHead';

type PortalTab = 'overview' | 'orders' | 'support' | 'notifications' | 'settings';

export function CustomerPortalPage() {
  const { orderNumber } = useParams<{ orderNumber?: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { settings, user, authLoading, logout, refreshUser, notify } = useStore();

  const resolveInitialTab = (): PortalTab => {
    if (orderNumber || location.pathname.includes('/account/orders')) return 'orders';
    if (location.pathname.includes('/account/support')) return 'support';
    if (location.pathname.includes('/account/notifications')) return 'notifications';
    if (location.pathname.includes('/account/settings')) return 'settings';
    return 'overview';
  };

  const [activeTab, setActiveTab] = useState<PortalTab>(resolveInitialTab);

  // Overview state
  const [overview, setOverview] = useState<any>(null);
  // Orders state
  const [orders, setOrders] = useState<any[]>([]);
  const [selectedOrderDetail, setSelectedOrderDetail] = useState<any>(null);
  const [loadingOrderDetail, setLoadingOrderDetail] = useState(false);

  // Support tickets state
  const [tickets, setTickets] = useState<any[]>([]);
  const [selectedTicket, setSelectedTicket] = useState<any>(null);
  const [ticketMessages, setTicketMessages] = useState<any[]>([]);
  const [replyText, setReplyText] = useState('');
  const [replyFile, setReplyFile] = useState<File | null>(null);

  // New ticket state
  const [newCategory, setNewCategory] = useState('order_issue');
  const [newOrderNumber, setNewOrderNumber] = useState('');
  const [newSubject, setNewSubject] = useState('');
  const [newMessage, setNewMessage] = useState('');
  const [newAttachment, setNewAttachment] = useState<File | null>(null);
  const [creatingTicket, setCreatingTicket] = useState(false);

  // Notifications state
  const [notifications, setNotifications] = useState<any[]>([]);

  // Profile form state
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [shipLine1, setShipLine1] = useState('');
  const [shipCity, setShipCity] = useState('');
  const [shipState, setShipState] = useState('');
  const [shipPostal, setShipPostal] = useState('');
  const [shipCountry, setShipCountry] = useState('United States');
  const [newPassword, setNewPassword] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    setActiveTab(resolveInitialTab());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.pathname, orderNumber]);

  const loadPortalData = useCallback(async () => {
    if (!user) return;
    try {
      const [ovRes, ordRes, tickRes, notifRes] = await Promise.all([
        apiFetch('/api/customer/overview'),
        apiFetch('/api/customer/orders'),
        apiFetch('/api/customer/tickets'),
        apiFetch('/api/customer/notifications'),
      ]);
      setOverview(ovRes);
      setOrders(ordRes.orders || []);
      setTickets(tickRes.tickets || []);
      setNotifications(notifRes.notifications || []);

      if (ovRes.profile) {
        setFullName(ovRes.profile.fullName || user.fullName || '');
        setPhone(ovRes.profile.phone || user.phone || '');
        const addr = ovRes.profile.defaultShippingAddress || {};
        setShipLine1(addr.line1 || '');
        setShipCity(addr.city || '');
        setShipState(addr.state || '');
        setShipPostal(addr.postalCode || '');
        setShipCountry(addr.country || 'United States');
      }
    } catch (err: any) {
      notify(err.message || 'Unable to load customer portal', 'error');
    }
  }, [user, notify]);

  useEffect(() => {
    loadPortalData();
  }, [loadPortalData]);

  const inspectOrder = useCallback(
    async (ordNum: string) => {
      setLoadingOrderDetail(true);
      try {
        const res = await apiFetch(`/api/customer/orders/${encodeURIComponent(ordNum)}`);
        setSelectedOrderDetail(res);
      } catch (err: any) {
        notify(err.message || 'Could not load order details', 'error');
      } finally {
        setLoadingOrderDetail(false);
      }
    },
    [notify]
  );

  useEffect(() => {
    if (orderNumber && user) {
      inspectOrder(orderNumber);
    } else if (!orderNumber) {
      setSelectedOrderDetail(null);
    }
  }, [orderNumber, user, inspectOrder]);

  const openTicketThread = async (ticketId: string) => {
    try {
      const res = await apiFetch(`/api/customer/tickets/${ticketId}`);
      setSelectedTicket(res.ticket);
      setTicketMessages(res.messages || []);
    } catch (err: any) {
      notify(err.message || 'Unable to load ticket thread', 'error');
    }
  };

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingTicket(true);
    try {
      const fd = new FormData();
      fd.append('category', newCategory);
      fd.append('orderNumber', newOrderNumber);
      fd.append('subject', newSubject);
      fd.append('message', newMessage);
      if (newAttachment) fd.append('attachment', newAttachment);

      const res = await apiFetch('/api/customer/tickets', { method: 'POST', body: fd });
      notify(`Support Ticket ${res.ticketNumber} submitted`, 'success');
      setNewSubject('');
      setNewMessage('');
      setNewOrderNumber('');
      setNewAttachment(null);
      await loadPortalData();
      await openTicketThread(res.ticketId);
    } catch (err: any) {
      notify(err.message || 'Failed to create ticket', 'error');
    } finally {
      setCreatingTicket(false);
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTicket || !replyText.trim()) return;
    try {
      const fd = new FormData();
      fd.append('message', replyText.trim());
      if (replyFile) fd.append('attachment', replyFile);
      await apiFetch(`/api/customer/tickets/${selectedTicket.id}/messages`, { method: 'POST', body: fd });
      setReplyText('');
      setReplyFile(null);
      notify('Reply added to support ticket', 'success');
      await openTicketThread(selectedTicket.id);
      await loadPortalData();
    } catch (err: any) {
      notify(err.message || 'Reply failed', 'error');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const addr = {
        line1: shipLine1,
        city: shipCity,
        state: shipState,
        postalCode: shipPostal,
        country: shipCountry,
      };
      await apiFetch('/api/customer/profile', {
        method: 'PUT',
        body: JSON.stringify({
          fullName,
          phone,
          defaultShippingAddress: addr,
          defaultBillingAddress: addr,
          newPassword: newPassword.trim() || undefined,
        }),
      });
      setNewPassword('');
      await refreshUser();
      await loadPortalData();
      notify('Account details & addresses saved', 'success');
    } catch (err: any) {
      notify(err.message || 'Failed to update profile', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const markNotificationRead = async (id: string) => {
    await apiFetch(`/api/customer/notifications/${id}/read`, { method: 'PATCH' });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)));
  };

  if (authLoading) {
    return <div className="max-w-5xl mx-auto py-20 text-center text-sm text-slate-500">Loading your portal...</div>;
  }

  if (!user) {
    return <Navigate to="/login?redirect=/account" replace />;
  }

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const navItems: Array<{ id: PortalTab; label: string; path: string; icon: React.ReactNode; badge?: number }> = [
    { id: 'overview', label: 'Dashboard Overview', path: '/account', icon: <User className="w-4 h-4" /> },
    { id: 'orders', label: 'My Orders & Tracking', path: '/account/orders', icon: <Package className="w-4 h-4" />, badge: orders.length },
    { id: 'support', label: 'Support Inquiries', path: '/account/support', icon: <LifeBuoy className="w-4 h-4" />, badge: tickets.length },
    { id: 'notifications', label: 'Notifications', path: '/account/notifications', icon: <Bell className="w-4 h-4" />, badge: unreadCount || undefined },
    { id: 'settings', label: 'Profile & Addresses', path: '/account/settings', icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6 sm:space-y-8">
      <SEOHead title={`My Account Portal — ${settings.storeName}`} />

      {/* Top Portal Header */}
      <div className="bg-[#D6E6F2]/45 border border-[#6EB8E1]/35 rounded-2xl p-4 sm:p-6 flex flex-wrap items-center justify-between gap-4 no-print">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#1B6B99]">Original Maal Customer Portal</p>
          <h1 className="font-display text-xl sm:text-3xl font-bold text-[#132235] mt-0.5 break-words">
            Welcome back, {user.fullName || user.email}
          </h1>
          <p className="text-xs text-[#132235]/70 mt-1 break-all">
            {user.email} {user.phone ? `· ${user.phone}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
          <Link
            to="/shop"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-xl transition-colors whitespace-nowrap"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            Continue Shopping
          </Link>
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/');
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#FFFFFF] border border-[#D6E6F2] text-[#132235] hover:border-[#C8ABE6] hover:bg-[#C8ABE6]/30 rounded-xl transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 items-start">
        {/* Sidebar Navigation (Horizontal Scrollable Strip on Mobile, Vertical Sidebar on Desktop) */}
        <aside className="lg:col-span-3 bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-2 lg:p-3 flex lg:flex-col gap-1.5 lg:gap-1 overflow-x-auto scrollbar-none no-print shadow-xs">
          {navItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setSelectedOrderDetail(null);
                navigate(item.path);
              }}
              className={`lg:w-full flex items-center justify-between gap-2 px-3 sm:px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeTab === item.id
                  ? 'bg-[#6EB8E1] text-[#132235] font-bold'
                  : 'text-[#132235]/80 hover:bg-[#D6E6F2]/50 hover:text-[#132235]'
              }`}
            >
              <span className="inline-flex items-center gap-2 sm:gap-2.5">
                {item.icon}
                {item.label}
              </span>
              {item.badge !== undefined && item.badge > 0 && (
                <span
                  className={`font-mono text-[11px] px-1.5 py-0.5 rounded-md tabular-nums ${
                    activeTab === item.id ? 'bg-[#FFFFFF]/80 text-[#132235]' : 'bg-[#C8ABE6]/50 text-[#132235]'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          ))}
        </aside>

        {/* Main Portal Workspace */}
        <div className="lg:col-span-9 space-y-6">
          {/* 1. OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 sm:p-5 shadow-xs">
                  <p className="text-xs text-[#132235]/65">Total Orders</p>
                  <p className="font-mono text-2xl font-bold text-[#132235] mt-1 tabular-nums">
                    {overview?.stats?.totalOrders ?? 0}
                  </p>
                </div>
                <div className="bg-[#D6E6F2]/40 border border-[#6EB8E1]/35 rounded-2xl p-4 sm:p-5">
                  <p className="text-xs text-[#132235]/70">Active In-Progress</p>
                  <p className="font-mono text-2xl font-bold text-[#1B6B99] mt-1 tabular-nums">
                    {overview?.stats?.activeOrders ?? 0}
                  </p>
                </div>
                <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 sm:p-5 shadow-xs">
                  <p className="text-xs text-[#132235]/65">Delivered Orders</p>
                  <p className="font-mono text-2xl font-bold text-[#132235] mt-1 tabular-nums">
                    {overview?.stats?.completedOrders ?? 0}
                  </p>
                </div>
                <div className="bg-[#C8ABE6]/25 border border-[#C8ABE6]/50 rounded-2xl p-4 sm:p-5">
                  <p className="text-xs text-[#132235]/70">Pending Payments</p>
                  <p className="font-mono text-2xl font-bold text-[#132235] mt-1 tabular-nums">
                    {overview?.stats?.pendingPayments ?? 0}
                  </p>
                </div>
              </div>

              {/* Recent Purchases */}
              <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#132235]">Recent Purchases</h2>
                    <p className="text-xs text-[#132235]/65">
                      Lifetime spend:{' '}
                      <span className="font-mono font-semibold text-[#132235] tabular-nums">
                        {formatMoney(overview?.stats?.totalSpent || 0, settings.currencySymbol)}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/account/orders')}
                    className="text-xs font-semibold text-[#1B6B99] hover:underline cursor-pointer"
                  >
                    View All Orders
                  </button>
                </div>

                {orders.length === 0 ? (
                  <p className="text-xs text-[#132235]/65 py-6 text-center">
                    You have not placed any orders yet. Explore our flagship catalog to get started.
                  </p>
                ) : (
                  <div className="divide-y divide-[#D6E6F2]">
                    {orders.slice(0, 4).map((o) => (
                      <div key={o.id} className="py-3.5 flex flex-wrap items-center justify-between gap-4">
                        <div>
                          <p className="font-mono text-sm font-bold text-[#132235]">{o.orderNumber}</p>
                          <p className="text-xs text-[#132235]/65 mt-0.5">
                            {new Date(o.createdAt).toLocaleDateString()} · {ORDER_STATUS_LABELS[o.status] || o.status} · Payment: {o.paymentStatus}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-sm font-semibold text-[#132235] tabular-nums">
                            {formatMoney(o.grandTotal, settings.currencySymbol)}
                          </span>
                          <button
                            type="button"
                            onClick={() => navigate(`/account/orders/${o.orderNumber}`)}
                            className="px-3 py-1.5 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-lg transition-colors cursor-pointer"
                          >
                            Track &amp; Invoice
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 2. MY ORDERS & VISUAL TRACKING + PRINTABLE INVOICE TAB */}
          {activeTab === 'orders' && (
            <div className="space-y-6">
              {selectedOrderDetail ? (
                <div className="space-y-6">
                  <div className="flex flex-wrap items-center justify-between gap-4 no-print">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedOrderDetail(null);
                        navigate('/account/orders');
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#132235] hover:text-[#1B6B99] cursor-pointer"
                    >
                      <ArrowLeft className="w-4 h-4" />
                      Back to All Orders
                    </button>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setNewOrderNumber(selectedOrderDetail.order.order_number);
                          setNewSubject(`Question regarding Order ${selectedOrderDetail.order.order_number}`);
                          navigate('/account/support');
                        }}
                        className="px-3.5 py-2 text-xs font-semibold border border-[#D6E6F2] bg-[#FFFFFF] hover:bg-[#D6E6F2]/40 text-[#132235] rounded-lg transition-colors cursor-pointer"
                      >
                        Need Help with This Order?
                      </button>
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-lg transition-colors cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Download / Print Invoice
                      </button>
                    </div>
                  </div>

                  {/* 7-Step Visual Tracking Timeline */}
                  <OrderTrackingTimeline
                    status={selectedOrderDetail.order.status}
                    updatedAt={selectedOrderDetail.order.updated_at}
                    shipment={selectedOrderDetail.shipment}
                    timeline={selectedOrderDetail.timeline}
                    trackingEvents={selectedOrderDetail.trackingEvents}
                  />

                  {/* Tax Invoice Card */}
                  <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 sm:p-8 space-y-6 shadow-xs">
                    <div className="flex flex-wrap justify-between gap-4 pb-5 border-b border-[#D6E6F2]">
                      <div className="space-y-1.5">
                        <BrandLogo storeName={settings.storeName} logoUrl={settings.logoUrl} size="sm" />
                        <p className="text-xs font-semibold text-[#1B6B99] pt-1">Official Tax Invoice</p>
                        <h2 className="font-mono text-xl font-bold text-[#132235]">
                          #{selectedOrderDetail.order.order_number}
                        </h2>
                        <p className="text-xs text-[#132235]/65 font-mono tabular-nums">
                          Issued: {new Date(selectedOrderDetail.order.created_at).toLocaleString()}
                        </p>
                      </div>
                      <div className="text-xs text-[#132235]/75 sm:text-right space-y-0.5">
                        <p className="font-semibold text-[#132235]">{settings.storeName}</p>
                        <p>{settings.storeAddress}</p>
                        <p>{settings.businessEmail}</p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs text-slate-600">
                      <div>
                        <p className="font-semibold text-slate-900 mb-1">Shipping Destination</p>
                        <p>{selectedOrderDetail.order.customer_name}</p>
                        <p>{selectedOrderDetail.order.shippingAddress?.line1}</p>
                        <p>
                          {selectedOrderDetail.order.shippingAddress?.city},{' '}
                          {selectedOrderDetail.order.shippingAddress?.state}{' '}
                          {selectedOrderDetail.order.shippingAddress?.postalCode}
                        </p>
                        <p>{selectedOrderDetail.order.shippingAddress?.country}</p>
                      </div>
                      <div className="sm:text-right">
                        <p className="font-semibold text-slate-900 mb-1">Payment Summary</p>
                        <p>Method: {String(selectedOrderDetail.order.payment_method).toUpperCase()}</p>
                        <p>Payment Status: {String(selectedOrderDetail.order.payment_status).toUpperCase()}</p>
                        <p>Delivery Method: {selectedOrderDetail.order.shipping_method_name}</p>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[520px] text-xs sm:text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                            <th className="pb-2.5">Product</th>
                            <th className="pb-2.5">SKU</th>
                            <th className="pb-2.5 text-right">Qty</th>
                            <th className="pb-2.5 text-right">Unit Price</th>
                            <th className="pb-2.5 text-right">Line Total</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {selectedOrderDetail.items.map((it: any) => (
                            <tr key={it.id}>
                              <td className="py-3 pr-3">
                                <p className="font-semibold text-slate-900">{it.product_title}</p>
                                {it.variation_label && <p className="text-xs text-slate-500">{it.variation_label}</p>}
                              </td>
                              <td className="py-3 font-mono text-xs text-slate-500">{it.sku}</td>
                              <td className="py-3 text-right font-mono tabular-nums">{it.quantity}</td>
                              <td className="py-3 text-right font-mono tabular-nums">
                                {formatMoney(Number(it.unit_price), settings.currencySymbol)}
                              </td>
                              <td className="py-3 text-right font-mono font-semibold tabular-nums">
                                {formatMoney(Number(it.line_total), settings.currencySymbol)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <div className="max-w-xs ml-auto space-y-1.5 text-xs pt-4 border-t border-slate-200">
                      <div className="flex justify-between text-slate-600">
                        <span>Subtotal</span>
                        <span className="font-mono tabular-nums">
                          {formatMoney(selectedOrderDetail.order.subtotal, settings.currencySymbol)}
                        </span>
                      </div>
                      {selectedOrderDetail.order.discountTotal > 0 && (
                        <div className="flex justify-between text-emerald-700">
                          <span>Discount</span>
                          <span className="font-mono tabular-nums">
                            -{formatMoney(selectedOrderDetail.order.discountTotal, settings.currencySymbol)}
                          </span>
                        </div>
                      )}
                      <div className="flex justify-between text-slate-600">
                        <span>Shipping</span>
                        <span className="font-mono tabular-nums">
                          {formatMoney(selectedOrderDetail.order.shippingFee, settings.currencySymbol)}
                        </span>
                      </div>
                      <div className="flex justify-between text-slate-600">
                        <span>Tax</span>
                        <span className="font-mono tabular-nums">
                          {formatMoney(selectedOrderDetail.order.taxAmount, settings.currencySymbol)}
                        </span>
                      </div>
                      <div className="flex justify-between text-base font-bold text-slate-950 pt-2 border-t border-slate-200">
                        <span>Total</span>
                        <span className="font-mono tabular-nums">
                          {formatMoney(selectedOrderDetail.order.grandTotal, settings.currencySymbol)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ) : loadingOrderDetail ? (
                <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-12 text-center text-sm text-[#132235]/65">
                  Loading order tracking &amp; invoice...
                </div>
              ) : (
                <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-6 space-y-5 shadow-xs">
                  <div>
                    <h2 className="font-display text-xl font-bold text-[#132235]">My Orders &amp; Shipments</h2>
                    <p className="text-xs text-[#132235]/65 mt-0.5">
                      Select any order to inspect purchased items, live 7-stage fulfillment progress, carrier tracking, and printable invoices.
                    </p>
                  </div>

                  {orders.length === 0 ? (
                    <div className="py-10 text-center space-y-3">
                      <Package className="w-8 h-8 text-[#6EB8E1] mx-auto" />
                      <p className="text-sm text-[#132235]/75">No orders linked to your account yet.</p>
                      <Link
                        to="/shop"
                        className="inline-block px-4 py-2 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-lg transition-colors"
                      >
                        Browse Flagship Catalog
                      </Link>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      {orders.map((o) => (
                        <div
                          key={o.id}
                          className="border border-[#D6E6F2] rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-[#6EB8E1] transition-colors"
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2 text-xs">
                              <span className="font-mono text-sm font-bold text-[#132235]">{o.orderNumber}</span>
                              <span className="text-[#6EB8E1]">·</span>
                              <span className="font-semibold text-[#1B6B99]">
                                {ORDER_STATUS_LABELS[o.status] || o.status}
                              </span>
                              <span className="text-[#6EB8E1]">·</span>
                              <span className="text-[#132235]/60 font-mono tabular-nums">
                                {new Date(o.createdAt).toLocaleDateString()}
                              </span>
                            </div>
                            <p className="text-xs text-[#132235]/75">
                              {o.items?.length || 0} item(s) · Payment: {String(o.paymentStatus).toUpperCase()} ({String(o.paymentMethod).toUpperCase()})
                              {o.trackingNumber ? ` · Tracking #${o.trackingNumber}` : ''}
                            </p>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="font-mono text-base font-bold text-[#132235] tabular-nums">
                              {formatMoney(o.grandTotal, settings.currencySymbol)}
                            </span>
                            <button
                              type="button"
                              onClick={() => navigate(`/account/orders/${o.orderNumber}`)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-lg transition-colors cursor-pointer"
                            >
                              <Truck className="w-3.5 h-3.5" />
                              View Details &amp; Track
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* 3. CUSTOMER QUERIES & SUPPORT TICKET SYSTEM */}
          {activeTab === 'support' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              {/* Ticket List + New Ticket Form */}
              <div className="lg:col-span-5 space-y-6">
                <form
                  onSubmit={handleCreateTicket}
                  className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-5 space-y-3.5 shadow-xs"
                >
                  <h2 className="font-display text-base font-bold text-[#132235]">Open New Support Ticket</h2>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    className="w-full px-3 py-2 text-xs bg-[#FFFFFF] border border-[#D6E6F2] rounded-lg focus:outline-none focus:border-[#6EB8E1]"
                  >
                    <option value="order_issue">Order Issue</option>
                    <option value="product_question">Product Question</option>
                    <option value="shipping">Shipping &amp; Delivery</option>
                    <option value="returns">Returns &amp; Refunds</option>
                    <option value="billing">Payment &amp; Billing</option>
                  </select>
                  <input
                    type="text"
                    value={newOrderNumber}
                    onChange={(e) => setNewOrderNumber(e.target.value)}
                    placeholder="Order # (Optional, e.g. OM-2026...)"
                    className="w-full px-3 py-2 text-xs font-mono bg-[#FFFFFF] border border-[#D6E6F2] rounded-lg focus:outline-none focus:border-[#6EB8E1]"
                  />
                  <input
                    type="text"
                    required
                    value={newSubject}
                    onChange={(e) => setNewSubject(e.target.value)}
                    placeholder="Brief Subject *"
                    className="w-full px-3 py-2 text-xs bg-[#FFFFFF] border border-[#D6E6F2] rounded-lg focus:outline-none focus:border-[#6EB8E1]"
                  />
                  <textarea
                    required
                    rows={3}
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder="Describe your question or issue..."
                    className="w-full px-3 py-2 text-xs bg-[#FFFFFF] border border-[#D6E6F2] rounded-lg focus:outline-none focus:border-[#6EB8E1]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="inline-flex items-center gap-1.5 text-xs text-[#132235] bg-[#D6E6F2]/60 hover:bg-[#D6E6F2] px-3 py-1.5 rounded-lg cursor-pointer truncate max-w-full min-w-0 transition-colors">
                      <Paperclip className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{newAttachment ? newAttachment.name : 'Attach File'}</span>
                      <input
                        type="file"
                        onChange={(e) => setNewAttachment(e.target.files?.[0] || null)}
                        className="hidden"
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={creatingTicket}
                      className="px-4 py-2 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-lg transition-colors cursor-pointer"
                    >
                      {creatingTicket ? 'Submitting...' : 'Submit Ticket'}
                    </button>
                  </div>
                </form>

                <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-5 space-y-3 shadow-xs">
                  <h3 className="font-display text-sm font-bold text-[#132235]">Your Support History</h3>
                  {tickets.length === 0 ? (
                    <p className="text-xs text-[#132235]/65">No support inquiries submitted yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {tickets.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => openTicketThread(t.id)}
                          className={`w-full text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                            selectedTicket?.id === t.id
                              ? 'border-[#6EB8E1] bg-[#D6E6F2]/45'
                              : 'border-[#D6E6F2] hover:bg-[#D6E6F2]/25'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[11px] text-[#132235]/65">
                            <span className="font-mono font-semibold text-[#132235]">{t.ticket_number}</span>
                            <span className="capitalize font-semibold text-[#1B6B99]">
                              {String(t.status).replace(/_/g, ' ')}
                            </span>
                          </div>
                          <p className="text-xs font-semibold text-[#132235] mt-1 line-clamp-1">{t.subject}</p>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Ticket Conversation Thread */}
              <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 sm:p-6 min-h-[420px] flex flex-col justify-between shadow-xs">
                {!selectedTicket ? (
                  <div className="my-auto text-center space-y-2 py-16">
                    <FileText className="w-8 h-8 text-[#6EB8E1] mx-auto" />
                    <p className="text-sm font-semibold text-[#132235]">Select a ticket to read conversation</p>
                    <p className="text-xs text-[#132235]/65">
                      View concierge responses, attached screenshots, and reply in real time.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="space-y-4">
                      <div className="pb-4 border-b border-[#D6E6F2]">
                        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs text-[#132235]/65">
                          <span className="font-mono font-semibold text-[#132235]">{selectedTicket.ticket_number}</span>
                          <span>·</span>
                          <span className="capitalize">{selectedTicket.category.replace(/_/g, ' ')}</span>
                          {selectedTicket.order_number && (
                            <>
                              <span>·</span>
                              <span className="font-mono">Order {selectedTicket.order_number}</span>
                            </>
                          )}
                        </div>
                        <h3 className="font-display text-lg font-bold text-[#132235] mt-1">{selectedTicket.subject}</h3>
                      </div>

                      <div className="space-y-3 max-h-80 overflow-y-auto pr-1">
                        {ticketMessages.map((m) => {
                          const isAdminMsg = m.sender_role === 'admin';
                          return (
                            <div
                              key={m.id}
                              className={`p-3.5 rounded-xl text-xs space-y-1.5 ${
                                isAdminMsg
                                  ? 'bg-[#C8ABE6]/25 border border-[#C8ABE6]/60 ml-2 sm:ml-4'
                                  : 'bg-[#D6E6F2]/40 border border-[#D6E6F2] mr-2 sm:mr-4'
                              }`}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#132235]/65">
                                <span className="font-semibold text-[#132235]">
                                  {m.sender_name} {isAdminMsg ? '(Concierge Support)' : '(You)'}
                                </span>
                                <span className="font-mono tabular-nums">
                                  {new Date(m.created_at).toLocaleString()}
                                </span>
                              </div>
                              <p className="text-[#132235]/85 whitespace-pre-wrap leading-relaxed">{m.message}</p>
                              {m.attachments?.length > 0 && (
                                <div className="pt-1 flex flex-wrap gap-2">
                                  {m.attachments.map((att: any, idx: number) => (
                                    <a
                                      key={idx}
                                      href={att.url}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#1B6B99] underline"
                                    >
                                      <Paperclip className="w-3 h-3" />
                                      {att.name}
                                    </a>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <form onSubmit={handleSendReply} className="pt-4 mt-4 border-t border-[#D6E6F2] space-y-3">
                      <textarea
                        rows={2}
                        required
                        value={replyText}
                        onChange={(e) => setReplyText(e.target.value)}
                        placeholder="Write a reply to customer support..."
                        className="w-full px-3 py-2 text-xs bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-1.5 max-w-full min-w-0 text-xs text-[#132235] bg-[#D6E6F2]/60 hover:bg-[#D6E6F2] px-3 py-1.5 rounded-lg cursor-pointer transition-colors">
                          <Paperclip className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{replyFile ? replyFile.name : 'Attach Screenshot'}</span>
                          <input
                            type="file"
                            onChange={(e) => setReplyFile(e.target.files?.[0] || null)}
                            className="hidden"
                          />
                        </label>
                        <button
                          type="submit"
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-lg transition-colors cursor-pointer"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Send Reply
                        </button>
                      </div>
                    </form>
                  </>
                )}
              </div>
            </div>
          )}

          {/* 4. NOTIFICATIONS TAB */}
          {activeTab === 'notifications' && (
            <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs">
              <h2 className="font-display text-xl font-bold text-[#132235]">Order &amp; Support Notifications</h2>
              {notifications.length === 0 ? (
                <p className="text-xs text-[#132235]/65 py-8 text-center">No notifications yet.</p>
              ) : (
                <div className="divide-y divide-[#D6E6F2]">
                  {notifications.map((n) => (
                    <div key={n.id} className="py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-2 sm:gap-4">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          {!n.is_read && <span className="w-2 h-2 rounded-full bg-[#C8ABE6]" />}
                          <p className="text-sm font-semibold text-[#132235]">{n.title}</p>
                        </div>
                        <p className="text-xs text-[#132235]/75">{n.body}</p>
                        <p className="text-[11px] font-mono text-[#132235]/55 tabular-nums">
                          <Clock className="w-3 h-3 inline mr-1" />
                          {new Date(n.created_at).toLocaleString()}
                        </p>
                      </div>
                      {!n.is_read && (
                        <button
                          type="button"
                          onClick={() => markNotificationRead(n.id)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B6B99] hover:underline shrink-0 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Mark read
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 5. PROFILE & SAVED ADDRESSES TAB */}
          {activeTab === 'settings' && (
            <form
              onSubmit={handleSaveProfile}
              className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 sm:p-8 space-y-6 shadow-xs"
            >
              <div>
                <h2 className="font-display text-xl font-bold text-[#132235]">Account Information &amp; Saved Address</h2>
                <p className="text-xs text-[#132235]/65 mt-0.5">
                  Your saved address automatically pre-fills during future checkouts.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#132235] mb-1">Full Name</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#132235] mb-1">Phone Number</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                  />
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t border-[#D6E6F2]">
                <h3 className="text-sm font-bold text-[#132235]">Default Shipping &amp; Billing Address</h3>
                <input
                  type="text"
                  value={shipLine1}
                  onChange={(e) => setShipLine1(e.target.value)}
                  placeholder="Street Address & Apartment"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <input
                    type="text"
                    value={shipCity}
                    onChange={(e) => setShipCity(e.target.value)}
                    placeholder="City"
                    className="px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                  />
                  <input
                    type="text"
                    value={shipState}
                    onChange={(e) => setShipState(e.target.value)}
                    placeholder="State / Province"
                    className="px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                  />
                  <input
                    type="text"
                    value={shipPostal}
                    onChange={(e) => setShipPostal(e.target.value)}
                    placeholder="Postal Code"
                    className="px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                  />
                </div>
              </div>

              <div className="pt-4 border-t border-[#D6E6F2]">
                <label className="block text-xs font-semibold text-[#132235] mb-1">
                  Update Password (Optional — leave blank to keep current password)
                </label>
                <input
                  type="password"
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New password (min. 6 characters)"
                  className="w-full max-w-md px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                />
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className="px-6 py-2.5 text-sm font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-xl transition-colors cursor-pointer"
              >
                {savingProfile ? 'Saving...' : 'Save Account Preferences'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
