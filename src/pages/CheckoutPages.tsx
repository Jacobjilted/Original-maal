import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  CreditCard,
  KeyRound,
  Lock,
  MessageCircle,
  Printer,
  Search,
  ShieldCheck,
  Tag,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiFetch, buildWhatsAppChatUrl, formatMoney } from '../lib/api';
import { BrandLogo, OrderTrackingTimeline, SEOHead, SmartImage } from '../components/SEOHead';

// ============================================================================
// 1. Checkout Page (Guest & Registered, Coupons, Shipping, Tax, Multi-Gateway)
// ============================================================================
export function CheckoutPage() {
  const navigate = useNavigate();
  const {
    settings,
    user,
    cart,
    cartSubtotal,
    shippingMethods,
    paymentGateways,
    clearCart,
    notify,
  } = useStore();

  const [customerName, setCustomerName] = useState(user?.fullName || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('');
  const [stateRegion, setStateRegion] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [country, setCountry] = useState('United States');
  const [sameBilling, setSameBilling] = useState(true);
  const [billingLine1, setBillingLine1] = useState('');
  const [customerNotes, setCustomerNotes] = useState('');

  const [selectedShippingId, setSelectedShippingId] = useState('');
  const [selectedGateway, setSelectedGateway] = useState('');

  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{
    code: string;
    description: string;
    discountAmount: number;
    freeShipping: boolean;
  } | null>(null);

  const [placingOrder, setPlacingOrder] = useState(false);

  useEffect(() => {
    if (user) {
      setCustomerName((v) => v || user.fullName);
      setCustomerEmail((v) => v || user.email);
      setCustomerPhone((v) => v || user.phone);
      apiFetch('/api/auth/me')
        .then((res) => {
          const addr = res.profile?.defaultShippingAddress;
          if (addr?.line1) {
            setLine1((v) => v || addr.line1);
            setCity((v) => v || addr.city || '');
            setStateRegion((v) => v || addr.state || '');
            setPostalCode((v) => v || addr.postalCode || '');
            setCountry((v) => v || addr.country || 'United States');
          }
        })
        .catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    if (!selectedShippingId && shippingMethods.length > 0) {
      setSelectedShippingId(shippingMethods[0].id);
    }
  }, [shippingMethods, selectedShippingId]);

  useEffect(() => {
    if (!selectedGateway && paymentGateways.length > 0) {
      setSelectedGateway(paymentGateways[0].gateway_code);
    }
  }, [paymentGateways, selectedGateway]);

  if (cart.length === 0) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center space-y-4">
        <SEOHead title={`Checkout — ${settings.storeName}`} />
        <h1 className="font-display text-2xl font-bold text-[#132235]">Your Bag is Empty</h1>
        <p className="text-sm text-[#132235]/70">Add products to your bag before proceeding to checkout.</p>
        <Link to="/shop" className="inline-block px-5 py-2.5 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-xl transition-colors">
          Return to Shop
        </Link>
      </div>
    );
  }

  const chosenShip = shippingMethods.find((s) => s.id === selectedShippingId) || shippingMethods[0];
  const baseShippingFee = chosenShip
    ? chosenShip.free_shipping_threshold !== null && cartSubtotal >= Number(chosenShip.free_shipping_threshold)
      ? 0
      : Number(chosenShip.base_fee)
    : 0;

  const effectiveShippingFee = appliedCoupon?.freeShipping ? 0 : baseShippingFee;
  const discountAmount = appliedCoupon
    ? appliedCoupon.freeShipping
      ? baseShippingFee
      : appliedCoupon.discountAmount
    : 0;

  const taxableSubtotal = Math.max(0, cartSubtotal - (appliedCoupon?.freeShipping ? 0 : discountAmount));
  const taxAmount = Math.round(((taxableSubtotal * settings.taxRatePercent) / 100) * 100) / 100;
  const grandTotal = Math.round((taxableSubtotal + effectiveShippingFee + taxAmount) * 100) / 100;

  const handleApplyCoupon = async () => {
    if (!couponInput.trim()) return;
    try {
      const res = await apiFetch('/api/store/coupons/validate', {
        method: 'POST',
        body: JSON.stringify({
          code: couponInput.trim(),
          subtotal: cartSubtotal,
          shippingFee: baseShippingFee,
          customerEmail,
          items: cart.map((i) => ({
            productId: i.productId,
            categoryId: i.categoryId,
            lineTotal: i.unitPrice * i.quantity,
          })),
        }),
      });
      setAppliedCoupon(res);
      notify(`Applied coupon ${res.code}`, 'success', res.description);
    } catch (err: any) {
      setAppliedCoupon(null);
      notify(err.message || 'Invalid coupon code', 'error');
    }
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setPlacingOrder(true);
    try {
      const shippingAddress = {
        fullName: customerName,
        line1,
        city,
        state: stateRegion,
        postalCode,
        country,
      };
      const billingAddress = sameBilling
        ? shippingAddress
        : { ...shippingAddress, line1: billingLine1 || line1 };

      const res = await apiFetch('/api/store/checkout', {
        method: 'POST',
        body: JSON.stringify({
          customerName,
          customerEmail,
          customerPhone,
          shippingAddress,
          billingAddress,
          shippingMethodId: selectedShippingId,
          paymentMethod: selectedGateway,
          couponCode: appliedCoupon?.code || '',
          customerNotes,
          items: cart.map((i) => ({
            productId: i.productId,
            variationId: i.variationId,
            quantity: i.quantity,
          })),
        }),
      });

      clearCart();
      if (res.activationLink) {
        try {
          sessionStorage.setItem(`verve_activation_${res.orderNumber}`, res.activationLink);
        } catch {
          // Ignore storage error
        }
      }

      if (res.paymentSession?.requiresHostedRedirect && res.paymentSession?.hostedCheckoutUrl) {
        if (res.paymentSession.hostedCheckoutUrl.startsWith('http')) {
          window.location.href = res.paymentSession.hostedCheckoutUrl;
        } else {
          navigate(res.paymentSession.hostedCheckoutUrl);
        }
      } else {
        navigate(`/order-confirmation/${res.orderNumber}`);
      }
    } catch (err: any) {
      notify(err.message || 'Checkout failed', 'error');
    } finally {
      setPlacingOrder(false);
    }
  };

  const activeGatewayObj = paymentGateways.find((g) => g.gateway_code === selectedGateway);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10">
      <SEOHead title={`Secure Checkout — ${settings.storeName}`} />

      <div className="mb-6 sm:mb-8">
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#132235]">Secure Checkout</h1>
        {!user && (
          <p className="text-xs text-[#132235]/75 mt-1">
            Checking out as a guest? No password needed right now—we’ll automatically associate your order and send a secure 1-click account activation link after purchase.{' '}
            <Link to="/login" className="text-[#1B6B99] font-semibold underline hover:text-[#132235]">
              Already have an account? Sign in
            </Link>
          </p>
        )}
      </div>

      <form onSubmit={handlePlaceOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-10 items-start">
        <div className="lg:col-span-7 space-y-5 sm:space-y-6">
          {/* Contact Information */}
          <section className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs">
            <h2 className="font-display text-lg font-bold text-[#132235]">1. Contact Information</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#132235] mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Claire Bennett"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#132235] mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#132235] mb-1">Mobile / WhatsApp Number *</label>
                <input
                  type="tel"
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+92 315 5768121"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                />
              </div>
            </div>
          </section>

          {/* Shipping & Billing Details */}
          <section className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs">
            <h2 className="font-display text-lg font-bold text-[#132235]">2. Shipping &amp; Billing Address</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#132235] mb-1">Street Address *</label>
                <input
                  type="text"
                  required
                  value={line1}
                  onChange={(e) => setLine1(e.target.value)}
                  placeholder="742 Evergreen Terrace, Apt 4B"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#132235] mb-1">City *</label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="San Francisco"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#132235] mb-1">State / Province *</label>
                <input
                  type="text"
                  required
                  value={stateRegion}
                  onChange={(e) => setStateRegion(e.target.value)}
                  placeholder="CA"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#132235] mb-1">Postal / ZIP Code *</label>
                <input
                  type="text"
                  required
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  placeholder="94107"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl font-mono focus:outline-none focus:border-[#6EB8E1]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#132235] mb-1">Country *</label>
                <input
                  type="text"
                  required
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                />
              </div>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[#132235] pt-1 cursor-pointer">
              <input
                type="checkbox"
                checked={sameBilling}
                onChange={(e) => setSameBilling(e.target.checked)}
                className="accent-[#6EB8E1]"
              />
              Billing address is the same as shipping address
            </label>

            {!sameBilling && (
              <div>
                <label className="block text-xs font-semibold text-[#132235] mb-1">Billing Street Address</label>
                <input
                  type="text"
                  required
                  value={billingLine1}
                  onChange={(e) => setBillingLine1(e.target.value)}
                  placeholder="Billing street, suite, city..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-[#132235] mb-1">Delivery Notes (Optional)</label>
              <textarea
                rows={2}
                value={customerNotes}
                onChange={(e) => setCustomerNotes(e.target.value)}
                placeholder="Gate code, concierge instructions, or gift note..."
                className="w-full px-3.5 py-2 text-xs bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
              />
            </div>
          </section>

          {/* Shipping Method */}
          <section className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 sm:p-6 space-y-3 shadow-xs">
            <h2 className="font-display text-lg font-bold text-[#132235]">3. Delivery Method</h2>
            <div className="space-y-2.5">
              {shippingMethods.map((sm) => {
                const isFree =
                  sm.free_shipping_threshold !== null && cartSubtotal >= Number(sm.free_shipping_threshold);
                return (
                  <label
                    key={sm.id}
                    className={`flex items-center justify-between gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                      selectedShippingId === sm.id ? 'border-[#6EB8E1] bg-[#D6E6F2]/45' : 'border-[#D6E6F2] hover:border-[#6EB8E1]/60'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <input
                        type="radio"
                        name="shippingMethod"
                        checked={selectedShippingId === sm.id}
                        onChange={() => setSelectedShippingId(sm.id)}
                        className="mt-1 accent-[#6EB8E1] shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#132235]">{sm.name}</p>
                        <p className="text-xs text-[#132235]/65">
                          {sm.description} ({sm.estimated_days_min}–{sm.estimated_days_max} business days)
                        </p>
                      </div>
                    </div>
                    <span className="text-sm font-mono font-semibold text-[#132235] tabular-nums shrink-0">
                      {isFree ? 'FREE' : formatMoney(Number(sm.base_fee), settings.currencySymbol)}
                    </span>
                  </label>
                );
              })}
            </div>
          </section>

          {/* Payment Method */}
          <section className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[#132235]">4. Payment Method</h2>
              <span className="inline-flex items-center gap-1 text-xs text-[#1B6B99] font-semibold">
                <Lock className="w-3.5 h-3.5" />
                Secure Checkout
              </span>
            </div>

            <div className="space-y-2.5">
              {paymentGateways.map((gw) => (
                <label
                  key={gw.gateway_code}
                  className={`block p-4 rounded-xl border cursor-pointer transition-colors ${
                    selectedGateway === gw.gateway_code
                      ? 'border-[#6EB8E1] bg-[#D6E6F2]/45'
                      : 'border-[#D6E6F2] hover:border-[#C8ABE6]'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <input
                        type="radio"
                        name="gateway"
                        checked={selectedGateway === gw.gateway_code}
                        onChange={() => setSelectedGateway(gw.gateway_code)}
                        className="accent-[#6EB8E1]"
                      />
                      <span className="text-sm font-semibold text-[#132235]">{gw.display_name}</span>
                    </div>
                    {gw.mode === 'test' && !['cod', 'bank_transfer'].includes(gw.gateway_code) && (
                      <span className="text-[11px] font-mono text-[#132235]/60 uppercase">{gw.mode} mode</span>
                    )}
                  </div>
                  <p className="text-xs text-[#132235]/70 mt-1.5 pl-7">{gw.description}</p>
                </label>
              ))}
            </div>

            {activeGatewayObj?.instructions && (
              <div className="p-3.5 rounded-xl bg-[#D6E6F2]/40 border border-[#D6E6F2] text-xs text-[#132235]">
                {activeGatewayObj.instructions}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Order Summary, Coupon & Submit */}
        <aside className="lg:col-span-5 bg-[#D6E6F2]/40 border border-[#6EB8E1]/35 rounded-2xl p-4 sm:p-6 space-y-5 lg:sticky lg:top-24">
          <h2 className="font-display text-lg font-bold text-[#132235]">Order Summary</h2>

          <div className="divide-y divide-[#6EB8E1]/20 max-h-72 overflow-y-auto pr-1">
            {cart.map((item) => (
              <div key={item.key} className="py-3 flex items-center gap-3">
                <div className="w-14 h-14 rounded-lg overflow-hidden bg-[#FFFFFF] border border-[#D6E6F2] shrink-0">
                  <SmartImage src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-semibold text-[#132235] truncate">{item.title}</p>
                  {item.variationLabel && <p className="text-[11px] text-[#132235]/65">{item.variationLabel}</p>}
                  <p className="text-[11px] font-mono text-[#132235]/65">Qty: {item.quantity}</p>
                </div>
                <span className="text-xs font-mono font-semibold text-[#132235] tabular-nums shrink-0">
                  {formatMoney(item.unitPrice * item.quantity, settings.currencySymbol)}
                </span>
              </div>
            ))}
          </div>

          {/* Coupon Code Input */}
          <div className="pt-2 space-y-2">
            <label className="block text-xs font-semibold text-[#132235]">Promo / Coupon Code</label>
            <div className="flex gap-2">
              <div className="relative flex-1 min-w-0">
                <Tag className="w-3.5 h-3.5 text-[#1B6B99] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                  placeholder="WELCOME15"
                  className="w-full pl-8 pr-3 py-2 text-xs font-mono bg-[#FFFFFF] border border-[#6EB8E1]/40 rounded-lg uppercase focus:outline-none focus:border-[#6EB8E1]"
                />
              </div>
              <button
                type="button"
                onClick={handleApplyCoupon}
                className="px-4 py-2 text-xs font-bold bg-[#C8ABE6] text-[#132235] rounded-lg hover:bg-[#6EB8E1] transition-colors cursor-pointer shrink-0"
              >
                Apply
              </button>
            </div>
            {appliedCoupon && (
              <div className="flex items-center justify-between text-xs text-[#132235] bg-[#FFFFFF] border border-[#6EB8E1] px-3 py-1.5 rounded-lg">
                <span className="font-semibold">Coupon {appliedCoupon.code} applied</span>
                <button
                  type="button"
                  onClick={() => setAppliedCoupon(null)}
                  className="underline font-semibold text-[#1B6B99] cursor-pointer"
                >
                  Remove
                </button>
              </div>
            )}
          </div>

          {/* Totals Breakdown */}
          <div className="space-y-2 pt-3 border-t border-[#6EB8E1]/25 text-sm">
            <div className="flex justify-between text-[#132235]/75">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">{formatMoney(cartSubtotal, settings.currencySymbol)}</span>
            </div>
            {discountAmount > 0 && (
              <div className="flex justify-between text-[#1B6B99] font-semibold">
                <span>Discount ({appliedCoupon?.code})</span>
                <span className="font-mono tabular-nums">-{formatMoney(discountAmount, settings.currencySymbol)}</span>
              </div>
            )}
            <div className="flex justify-between text-[#132235]/75">
              <span>Shipping ({chosenShip?.name || 'Standard'})</span>
              <span className="font-mono tabular-nums">
                {effectiveShippingFee === 0 ? 'FREE' : formatMoney(effectiveShippingFee, settings.currencySymbol)}
              </span>
            </div>
            <div className="flex justify-between text-[#132235]/75">
              <span>Estimated Tax ({settings.taxRatePercent}%)</span>
              <span className="font-mono tabular-nums">{formatMoney(taxAmount, settings.currencySymbol)}</span>
            </div>
            <div className="flex justify-between text-base font-bold text-[#132235] pt-3 border-t border-[#6EB8E1]/25">
              <span>Order Total</span>
              <span className="font-mono text-lg tabular-nums">
                {formatMoney(grandTotal, settings.currencySymbol)}
              </span>
            </div>
          </div>

          <button
            type="submit"
            disabled={placingOrder}
            className="w-full py-3.5 px-5 text-sm font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] disabled:bg-[#D6E6F2] text-[#132235] rounded-xl transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-xs"
          >
            <ShieldCheck className="w-4 h-4" />
            {placingOrder
              ? 'Verifying Stock & Creating Order...'
              : `Complete Order · ${formatMoney(grandTotal, settings.currencySymbol)}`}
          </button>
        </aside>
      </form>
    </div>
  );
}

// ============================================================================
// 2. Hosted Tokenized Payment Authorization Screen (Zero Raw Card Storage)
// ============================================================================
export function HostedGatewayPage() {
  const { paymentId } = useParams<{ paymentId: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { settings, notify } = useStore();
  const [session, setSession] = useState<any>(null);
  const [processing, setProcessing] = useState(false);

  const signature = searchParams.get('sig') || '';

  useEffect(() => {
    if (paymentId) {
      apiFetch(`/api/store/payments/${paymentId}`)
        .then(setSession)
        .catch(() => setSession(null));
    }
  }, [paymentId]);

  const completeHostedAuthorization = async (outcome: 'captured' | 'failed') => {
    if (!session) return;
    setProcessing(true);
    try {
      const res = await apiFetch(`/api/store/webhooks/payment/${session.gatewayCode}`, {
        method: 'POST',
        body: JSON.stringify({
          paymentId: session.id,
          outcome,
          signature,
          providerTokenRef: `${session.gatewayCode.toUpperCase()}_TOK_${Date.now()}`,
        }),
      });
      if (outcome === 'captured') {
        notify('Payment authorized & verified by server webhook', 'success');
        navigate(`/order-confirmation/${res.orderNumber}`);
      } else {
        notify('Payment authorization cancelled/declined', 'error');
        navigate(`/order-confirmation/${res.orderNumber}`);
      }
    } catch (err: any) {
      notify(err.message || 'Callback verification failed', 'error');
    } finally {
      setProcessing(false);
    }
  };

  if (!session) {
    return <div className="max-w-md mx-auto py-20 text-center text-sm text-slate-500">Loading payment session...</div>;
  }

  return (
    <div className="max-w-lg mx-auto px-4 py-8 sm:py-14">
      <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl shadow-lg p-5 sm:p-7 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#D6E6F2]">
          <div className="flex items-center gap-2.5 min-w-0">
            <CreditCard className="w-5 h-5 text-[#1B6B99] shrink-0" />
            <div className="min-w-0">
              <h1 className="font-display text-lg font-bold text-[#132235] truncate">{session.gatewayName}</h1>
              <p className="text-xs text-[#132235]/65">Hosted Tokenized Payment Vault ({session.mode.toUpperCase()})</p>
            </div>
          </div>
          <span className="font-mono text-lg font-bold text-[#132235] tabular-nums shrink-0">
            {formatMoney(session.amount, settings.currencySymbol)}
          </span>
        </div>

        <div className="bg-[#D6E6F2]/40 border border-[#6EB8E1]/30 rounded-xl p-4 text-xs text-[#132235]/80 space-y-1.5">
          <p>
            <strong>Order Reference:</strong> <span className="font-mono">{session.orderNumber}</span>
          </p>
          <p>
            <strong>Customer:</strong> {session.customerName} ({session.customerEmail})
          </p>
          <p className="text-[#132235]/65 pt-1">
            Security Notice: Sensitive card credentials are tokenized directly by the payment provider and never touch Original Maal’s database. Confirmation is verified via signed server-side webhook callback.
          </p>
        </div>

        <div className="space-y-3">
          <button
            type="button"
            disabled={processing}
            onClick={() => completeHostedAuthorization('captured')}
            className="w-full py-3.5 px-4 bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] text-sm font-bold rounded-xl transition-colors cursor-pointer"
          >
            {processing ? 'Verifying Server Callback...' : `Authorize Tokenized Payment (${formatMoney(session.amount, settings.currencySymbol)})`}
          </button>
          <button
            type="button"
            disabled={processing}
            onClick={() => completeHostedAuthorization('failed')}
            className="w-full py-2.5 px-4 bg-[#FFFFFF] border border-[#D6E6F2] text-[#132235] hover:bg-[#D6E6F2]/40 text-xs font-semibold rounded-xl cursor-pointer"
          >
            Simulate Declined / Cancelled Payment
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 3. Order Confirmation & Printable Receipt Page
// ============================================================================
export function OrderConfirmationPage() {
  const { orderNumber } = useParams<{ orderNumber: string }>();
  const { settings, user } = useStore();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activationLink, setActivationLink] = useState<string | null>(null);

  useEffect(() => {
    if (!orderNumber) return;
    try {
      const savedLink = sessionStorage.getItem(`verve_activation_${orderNumber}`);
      if (savedLink) setActivationLink(savedLink);
    } catch {
      // Ignore
    }

    apiFetch(`/api/store/orders/track/${orderNumber}`)
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [orderNumber]);

  if (loading) {
    return <div className="max-w-4xl mx-auto py-20 text-center text-sm text-slate-500">Loading order confirmation...</div>;
  }
  if (!data?.order) {
    return <div className="max-w-2xl mx-auto py-20 text-center text-sm text-slate-600">Order not found.</div>;
  }

  const { order, items, timeline, shipment, trackingEvents } = data;
  const orderWhatsAppUrl = buildWhatsAppChatUrl(
    settings.whatsappNumber,
    `Hello ${settings.storeName}! I just placed Order ${order.orderNumber} (${formatMoney(
      order.grandTotal,
      settings.currencySymbol
    )}) and wanted to confirm fulfillment details.`
  );

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-12 space-y-6 sm:space-y-8">
      <SEOHead title={`Order Confirmed ${order.orderNumber} — ${settings.storeName}`} />

      {/* Confirmation Hero */}
      <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 sm:p-8 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <CheckCircle2 className="w-7 h-7 text-[#1B6B99] shrink-0 mt-0.5" />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#1B6B99]">Order Successfully Recorded</p>
              <h1 className="font-display text-xl sm:text-3xl font-bold text-[#132235] mt-0.5 break-all">
                Order #{order.orderNumber}
              </h1>
              <p className="text-xs text-[#132235]/65 mt-1 break-words">
                Confirmation &amp; receipt dispatched to <strong>{order.customerEmail}</strong>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 no-print">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#D6E6F2] hover:bg-[#C8ABE6] text-[#132235] rounded-lg transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Invoice
            </button>
            <a
              href={orderWhatsAppUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-lg transition-colors"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp Support
            </a>
          </div>
        </div>

        {/* Post-Purchase Secure Account Activation Callout (Preferred Journey Step 5) */}
        {!user && activationLink && (
          <div className="mt-4 p-4 rounded-xl bg-[#D6E6F2]/55 border border-[#C8ABE6] flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
            <div className="flex items-start gap-3">
              <KeyRound className="w-5 h-5 text-[#1B6B99] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#132235]">
                  Your Customer Portal Account Has Been Created
                </p>
                <p className="text-xs text-[#132235]/75 mt-0.5">
                  We emailed a secure password-setup link to <strong>{order.customerEmail}</strong> (no plain-text passwords ever sent). Activate now to manage orders, invoices, and support tickets.
                </p>
              </div>
            </div>
            <Link
              to={activationLink}
              className="px-4 py-2.5 text-xs font-bold bg-[#C8ABE6] hover:bg-[#6EB8E1] text-[#132235] rounded-lg whitespace-nowrap shrink-0 transition-colors"
            >
              Set Password &amp; Activate Portal
            </Link>
          </div>
        )}
      </div>

      {/* Live 7-Step Tracking Timeline */}
      <OrderTrackingTimeline
        status={order.status}
        updatedAt={order.updatedAt}
        shipment={shipment}
        timeline={timeline}
        trackingEvents={trackingEvents}
      />

      {/* Itemized Tax Invoice Summary */}
      <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 sm:p-8 space-y-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-[#D6E6F2]">
          <BrandLogo storeName={settings.storeName} logoUrl={settings.logoUrl} size="sm" />
          <span className="text-xs font-mono text-[#132235]/65 break-all">TAX INVOICE · #{order.orderNumber}</span>
        </div>
        <div className="flex flex-wrap justify-between gap-6 pb-6 border-b border-[#D6E6F2] text-xs text-[#132235]/75">
          <div>
            <p className="font-semibold text-[#132235] mb-1">Billed &amp; Shipped To</p>
            <p>{order.customerName}</p>
            <p>{order.shippingAddress?.line1}</p>
            <p>
              {order.shippingAddress?.city}, {order.shippingAddress?.state} {order.shippingAddress?.postalCode}
            </p>
            <p>{order.customerPhone}</p>
          </div>
          <div className="sm:text-right">
            <p className="font-semibold text-[#132235] mb-1">Payment &amp; Shipping</p>
            <p>Method: {order.paymentMethod.toUpperCase()}</p>
            <p>Payment Status: {order.paymentStatus.toUpperCase()}</p>
            <p>Service: {order.shippingMethodName}</p>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[460px] text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500 text-left">
                <th className="pb-2.5">Item</th>
                <th className="pb-2.5">SKU</th>
                <th className="pb-2.5 text-right">Qty</th>
                <th className="pb-2.5 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((it: any) => (
                <tr key={it.id}>
                  <td className="py-3 pr-4">
                    <p className="font-semibold text-slate-900">{it.product_title}</p>
                    {it.variation_label && <p className="text-xs text-slate-500">{it.variation_label}</p>}
                  </td>
                  <td className="py-3 font-mono text-xs text-slate-500">{it.sku}</td>
                  <td className="py-3 text-right font-mono tabular-nums">{it.quantity}</td>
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
            <span className="font-mono tabular-nums">{formatMoney(order.subtotal, settings.currencySymbol)}</span>
          </div>
          {order.discountTotal > 0 && (
            <div className="flex justify-between text-emerald-700">
              <span>Discount {order.couponCode ? `(${order.couponCode})` : ''}</span>
              <span className="font-mono tabular-nums">-{formatMoney(order.discountTotal, settings.currencySymbol)}</span>
            </div>
          )}
          <div className="flex justify-between text-slate-600">
            <span>Shipping</span>
            <span className="font-mono tabular-nums">{formatMoney(order.shippingFee, settings.currencySymbol)}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Tax</span>
            <span className="font-mono tabular-nums">{formatMoney(order.taxAmount, settings.currencySymbol)}</span>
          </div>
          <div className="flex justify-between text-base font-bold text-slate-950 pt-2 border-t border-slate-200">
            <span>Grand Total</span>
            <span className="font-mono tabular-nums">{formatMoney(order.grandTotal, settings.currencySymbol)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 4. Public Live Order Tracking Lookup Page (/track-order)
// ============================================================================
export function PublicTrackOrderPage() {
  const { settings, notify } = useStore();
  const [orderInput, setOrderInput] = useState('');
  const [result, setResult] = useState<any>(null);
  const [searching, setSearching] = useState(false);

  const handleTrack = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!orderInput.trim()) return;
    setSearching(true);
    try {
      const res = await apiFetch(`/api/store/orders/track/${encodeURIComponent(orderInput.trim())}`);
      setResult(res);
    } catch (err: any) {
      setResult(null);
      notify(err.message || 'Order not found', 'error');
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      <SEOHead title={`Live Order Tracking — ${settings.storeName}`} />

      <div className="text-center max-w-xl mx-auto space-y-3">
        <p className="text-xs font-semibold text-[#1B6B99]">Real-Time Fulfillment Tracking</p>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#132235]">Track Your Order</h1>
        <p className="text-sm text-[#132235]/75">
          Enter your order number from your confirmation receipt to view live packing, carrier checkpoints, and estimated delivery timeframes.
        </p>

        <form onSubmit={handleTrack} className="flex flex-col min-[420px]:flex-row items-stretch min-[420px]:items-center gap-2 pt-2">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-[#1B6B99] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={orderInput}
              onChange={(e) => setOrderInput(e.target.value)}
              placeholder="OM-20261031-1024"
              className="w-full pl-10 pr-4 py-3 text-sm font-mono bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="px-6 py-3 text-sm font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-xl transition-colors cursor-pointer shrink-0"
          >
            {searching ? 'Checking...' : 'Track'}
          </button>
        </form>
      </div>

      {result?.order && (
        <OrderTrackingTimeline
          status={result.order.status}
          updatedAt={result.order.updatedAt}
          shipment={result.shipment}
          timeline={result.timeline}
          trackingEvents={result.trackingEvents}
        />
      )}
    </div>
  );
}
