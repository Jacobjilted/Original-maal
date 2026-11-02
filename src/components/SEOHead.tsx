import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Heart, Package, ShoppingBag, Star, Truck, XCircle } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatMoney, ORDER_STATUS_LABELS, TRACKING_MILESTONES } from '../lib/api';
import { Product } from '../types';

// ============================================================================
// 1. Dynamic SEO & Schema.org JSON-LD Head Manager
// ============================================================================
interface SEOHeadProps {
  title: string;
  description?: string;
  canonicalUrl?: string;
  ogImage?: string;
  ogType?: 'website' | 'product' | 'article';
  jsonLd?: Record<string, unknown> | Array<Record<string, unknown>>;
}

export function SEOHead({
  title,
  description,
  canonicalUrl,
  ogImage,
  ogType = 'website',
  jsonLd,
}: SEOHeadProps) {
  useEffect(() => {
    document.title = title;

    const setMeta = (selector: string, attrName: 'name' | 'property', attrVal: string, content: string) => {
      if (!content) return;
      let el = document.querySelector<HTMLMetaElement>(selector);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attrName, attrVal);
        document.head.appendChild(el);
      }
      el.setAttribute('content', content);
    };

    const resolvedUrl = canonicalUrl || `${window.location.origin}${window.location.pathname}`;
    const desc =
      description ||
      'Shop curated wireless audio, architectural lighting, contemporary apparel, and botanical skincare at Original Maal.';

    setMeta('meta[name="description"]', 'name', 'description', desc);
    setMeta('meta[property="og:title"]', 'property', 'og:title', title);
    setMeta('meta[property="og:description"]', 'property', 'og:description', desc);
    setMeta('meta[property="og:type"]', 'property', 'og:type', ogType);
    setMeta('meta[property="og:url"]', 'property', 'og:url', resolvedUrl);
    setMeta('meta[name="twitter:title"]', 'name', 'twitter:title', title);
    setMeta('meta[name="twitter:description"]', 'name', 'twitter:description', desc);

    if (ogImage) {
      const fullImg = ogImage.startsWith('http') ? ogImage : `${window.location.origin}${ogImage}`;
      setMeta('meta[property="og:image"]', 'property', 'og:image', fullImg);
      setMeta('meta[name="twitter:image"]', 'name', 'twitter:image', fullImg);
    }

    let linkCanonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!linkCanonical) {
      linkCanonical = document.createElement('link');
      linkCanonical.setAttribute('rel', 'canonical');
      document.head.appendChild(linkCanonical);
    }
    linkCanonical.setAttribute('href', resolvedUrl);

    const existingDynamicJsonLd = document.getElementById('dynamic-route-jsonld');
    if (existingDynamicJsonLd) {
      existingDynamicJsonLd.remove();
    }
    if (jsonLd) {
      const script = document.createElement('script');
      script.id = 'dynamic-route-jsonld';
      script.type = 'application/ld+json';
      script.textContent = JSON.stringify(jsonLd);
      document.head.appendChild(script);
    }
  }, [title, description, canonicalUrl, ogImage, ogType, jsonLd]);

  return null;
}

// ============================================================================
// 1B. Original Maal Signature Brand Logo Lockup
// ============================================================================
export function BrandLogo({
  name,
  storeName,
  subtitle,
  logoUrl = '',
  size = 'md',
  className = '',
}: {
  name?: string;
  storeName?: string;
  subtitle?: string;
  logoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}) {
  const resolvedName = (storeName || name || 'Original Maal').trim() || 'Original Maal';
  const iconDim = size === 'sm' ? 'w-7 h-7' : size === 'lg' ? 'w-10 h-10' : 'w-8 h-8';
  const textSize = size === 'sm' ? 'text-lg' : size === 'lg' ? 'text-2xl' : 'text-xl';
  const isDefaultName = resolvedName.toLowerCase() === 'original maal';

  return (
    <span className={`inline-flex items-center gap-2.5 whitespace-nowrap shrink-0 select-none ${className}`}>
      {logoUrl ? (
        <img src={logoUrl} alt={resolvedName} className={`${iconDim} rounded-lg object-contain bg-[#FFFFFF]`} />
      ) : (
        <svg
          viewBox="0 0 40 40"
          fill="none"
          aria-hidden="true"
          className={`${iconDim} shrink-0 rounded-xl shadow-xs`}
        >
          <rect x="0.75" y="0.75" width="38.5" height="38.5" rx="10.25" fill="#D6E6F2" stroke="#6EB8E1" strokeWidth="1.5" />
          <circle cx="15.5" cy="20.5" r="8.5" fill="#6EB8E1" />
          <circle cx="15.5" cy="20.5" r="4.2" fill="#FFFFFF" />
          <path
            d="M20.5 12.5H23.7L26.8 19.2L29.9 12.5H33.1V28.5H29.9V18.8L27.3 24.2H26.3L23.7 18.8V28.5H20.5V12.5Z"
            fill="#132235"
          />
          <circle cx="30.5" cy="9.5" r="3.2" fill="#C8ABE6" />
        </svg>
      )}
      <span className="inline-flex flex-col leading-tight">
        <span className={`font-display ${textSize} font-bold tracking-tight text-[#132235]`}>
          {isDefaultName ? (
            <>
              Original <span className="text-[#1B6B99]">Maal</span>
            </>
          ) : (
            resolvedName
          )}
        </span>
        {subtitle && <span className="text-[11px] font-medium text-[#132235]/65">{subtitle}</span>}
      </span>
    </span>
  );
}

// ============================================================================
// 2. Resilient Zero-Broken-Image Component
// ============================================================================
export function SmartImage({
  src,
  alt,
  className = '',
}: {
  src?: string | null;
  alt: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#D6E6F2] via-[#FFFFFF] to-[#C8ABE6]/35 text-[#132235]/60 p-4 text-center ${className}`}
        role="img"
        aria-label={alt}
      >
        <Package className="w-8 h-8 mb-2 text-[#6EB8E1]" />
        <span className="text-xs font-medium text-[#132235]/75 line-clamp-2 max-w-[18ch]">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

// ============================================================================
// 3. Storefront Product Card (Follows 1_ecommerce_retail.md & Zero-Pill Metadata)
// ============================================================================
export function ProductCard({ product }: { product: Product }) {
  const { settings, addToCart, wishlistIds, toggleWishlist } = useStore();
  const isWished = wishlistIds.includes(product.id);

  return (
    <article className="group flex flex-col bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-[#6EB8E1] hover:shadow-lg hover:shadow-[#6EB8E1]/15">
      <div className="relative aspect-[4/3] bg-[#D6E6F2]/45 overflow-hidden">
        <Link to={`/product/${product.slug}`} className="block w-full h-full">
          <SmartImage
            src={product.featuredImage}
            alt={product.title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </Link>

        {product.discountPercent > 0 && (
          <span className="absolute top-3 left-3 text-xs font-mono font-bold tracking-tight bg-[#C8ABE6] text-[#132235] px-2.5 py-1 rounded-md shadow-xs">
            -{product.discountPercent}%
          </span>
        )}

        <button
          type="button"
          onClick={() => toggleWishlist(product.id, product.title)}
          aria-label={isWished ? 'Remove from wishlist' : 'Save to wishlist'}
          className={`absolute top-3 right-3 w-9 h-9 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
            isWished
              ? 'bg-[#C8ABE6] text-[#132235]'
              : 'bg-[#FFFFFF]/90 text-[#132235] hover:bg-[#D6E6F2]'
          }`}
        >
          <Heart className={`w-4 h-4 ${isWished ? 'fill-current' : ''}`} />
        </button>
      </div>

      <div className="flex flex-col flex-1 p-5">
        {/* Clean unboxed metadata with typographic separator */}
        <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5">
          <span className="truncate">{product.categoryName}</span>
          {product.ratingAvg > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums text-[#132235] font-medium">
                <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                {product.ratingAvg.toFixed(1)}
              </span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className={product.inStock ? 'text-emerald-700 font-medium' : 'text-rose-600 font-medium'}>
            {product.inStock ? `${product.stockQuantity} in stock` : 'Out of stock'}
          </span>
        </div>

        <Link
          to={`/product/${product.slug}`}
          className="text-base font-semibold text-[#132235] group-hover:text-[#1B6B99] transition-colors line-clamp-2 mb-2"
        >
          {product.title}
        </Link>

        <p className="text-xs text-slate-500 line-clamp-2 mb-4 flex-1">{product.shortDescription}</p>

        <div className="flex items-center justify-between gap-3 pt-3 border-t border-[#D6E6F2]/70 mt-auto">
          <div className="flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-base font-semibold text-[#132235]">
              {formatMoney(product.effectivePrice, settings.currencySymbol)}
            </span>
            {product.salePrice !== null && product.salePrice < product.regularPrice && (
              <span className="text-xs text-slate-400 line-through">
                {formatMoney(product.regularPrice, settings.currencySymbol)}
              </span>
            )}
          </div>

          <button
            type="button"
            disabled={!product.inStock}
            onClick={() => addToCart(product, 1, null, true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-lg bg-[#6EB8E1] text-[#132235] hover:bg-[#C8ABE6] disabled:bg-[#D6E6F2]/60 disabled:text-slate-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
          >
            <ShoppingBag className="w-3.5 h-3.5" />
            {product.productType === 'variable' ? 'Quick Add' : 'Add to Cart'}
          </button>
        </div>
      </div>
    </article>
  );
}

// ============================================================================
// 4. Visual 7-Stage Order Tracking Timeline
// ============================================================================
export function OrderTrackingTimeline({
  status,
  updatedAt,
  shipment,
  timeline = [],
  trackingEvents = [],
}: {
  status: string;
  updatedAt?: string;
  shipment?: {
    shippingProvider: string;
    trackingNumber: string;
    trackingUrl?: string;
    dispatchedAt?: string | null;
    estimatedDeliveryDate?: string | null;
    deliveredAt?: string | null;
    remainingDays?: number | null;
  } | null;
  timeline?: Array<{ id: string; status: string; note: string; created_at: string }>;
  trackingEvents?: Array<{
    id: string;
    status_label: string;
    location: string;
    description: string;
    event_timestamp: string;
  }>;
}) {
  const isTerminated = status === 'cancelled' || status === 'refunded';
  const activeIdx = TRACKING_MILESTONES.findIndex((m) => m.key === status);
  const progressPercent = isTerminated
    ? 0
    : Math.max(8, Math.round(((Math.max(0, activeIdx) + 1) / TRACKING_MILESTONES.length) * 100));

  return (
    <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">Current Fulfillment Status</p>
          <div className="flex items-center gap-2.5 mt-1">
            {isTerminated ? (
              <XCircle className="w-5 h-5 text-rose-600" />
            ) : (
              <Truck className="w-5 h-5 text-[#1B6B99]" />
            )}
            <h3 className="text-lg font-bold text-[#132235]">
              {ORDER_STATUS_LABELS[status] || status}
            </h3>
          </div>
          {updatedAt && (
            <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
              Last updated: {new Date(updatedAt).toLocaleString()}
            </p>
          )}
        </div>

        {shipment && !isTerminated && (
          <div className="text-left sm:text-right space-y-1">
            {shipment.estimatedDeliveryDate && status !== 'delivered' && (
              <div className="text-sm font-semibold text-[#132235]">
                Estimated Delivery:{' '}
                <span className="text-[#1B6B99] font-mono tabular-nums">
                  {new Date(shipment.estimatedDeliveryDate).toLocaleDateString()}
                </span>
                {shipment.remainingDays !== null && shipment.remainingDays !== undefined && (
                  <span className="ml-2 text-xs font-medium text-emerald-700">
                    ({shipment.remainingDays === 0 ? 'Arriving today' : `${shipment.remainingDays}d remaining`})
                  </span>
                )}
              </div>
            )}
            {shipment.shippingProvider && (
              <p className="text-xs text-slate-600">
                Carrier: <span className="font-medium text-[#132235]">{shipment.shippingProvider}</span>
                {shipment.trackingNumber && (
                  <>
                    {' · '}Tracking:{' '}
                    {shipment.trackingUrl ? (
                      <a
                        href={shipment.trackingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono font-semibold text-[#1B6B99] underline"
                      >
                        {shipment.trackingNumber}
                      </a>
                    ) : (
                      <span className="font-mono font-semibold text-[#132235]">{shipment.trackingNumber}</span>
                    )}
                  </>
                )}
              </p>
            )}
          </div>
        )}
      </div>

      {isTerminated ? (
        <div className="p-4 rounded-xl bg-rose-50 border border-rose-200 text-sm text-rose-800">
          This order was marked as <strong>{ORDER_STATUS_LABELS[status]}</strong>. Any eligible inventory has been automatically restored.
        </div>
      ) : (
        <div className="space-y-4">
          <div className="w-full h-2.5 bg-[#D6E6F2] rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#6EB8E1] to-[#C8ABE6] transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {TRACKING_MILESTONES.map((step, idx) => {
              const completed = idx <= activeIdx;
              const isCurrent = idx === activeIdx;
              return (
                <div
                  key={step.key}
                  className={`p-3 rounded-xl border transition-colors ${
                    isCurrent
                      ? 'border-[#6EB8E1] bg-[#D6E6F2]/70'
                      : completed
                      ? 'border-[#C8ABE6] bg-[#C8ABE6]/20'
                      : 'border-[#D6E6F2] bg-[#FFFFFF] opacity-65'
                  }`}
                >
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="text-[11px] font-mono font-semibold text-slate-500">0{idx + 1}</span>
                    {completed && (
                      <span className="w-4 h-4 rounded-full bg-[#6EB8E1] text-[#132235] flex items-center justify-center">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-semibold text-[#132235] leading-snug">{step.label}</p>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {(trackingEvents.length > 0 || timeline.length > 0) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4 border-t border-[#D6E6F2]">
          <div>
            <h4 className="text-xs font-semibold text-slate-500 mb-3">Order Activity History</h4>
            <div className="space-y-3">
              {timeline.map((item) => (
                <div key={item.id} className="flex items-start gap-3 text-xs">
                  <div className="w-2 h-2 rounded-full bg-[#6EB8E1] mt-1.5 shrink-0" />
                  <div>
                    <p className="font-semibold text-[#132235]">
                      {ORDER_STATUS_LABELS[item.status] || item.status}
                    </p>
                    {item.note && <p className="text-slate-600 mt-0.5">{item.note}</p>}
                    <p className="text-slate-400 font-mono tabular-nums mt-0.5">
                      {new Date(item.created_at).toLocaleString()}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {trackingEvents.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-slate-500 mb-3">Carrier Scan Checkpoints</h4>
              <div className="space-y-3">
                {trackingEvents.map((ev) => (
                  <div key={ev.id} className="flex items-start gap-3 text-xs">
                    <div className="w-2 h-2 rounded-full bg-emerald-600 mt-1.5 shrink-0" />
                    <div>
                      <p className="font-semibold text-slate-900">
                        {ev.status_label}
                        {ev.location ? ` · ${ev.location}` : ''}
                      </p>
                      {ev.description && <p className="text-slate-600 mt-0.5">{ev.description}</p>}
                      <p className="text-slate-400 font-mono tabular-nums mt-0.5">
                        {new Date(ev.event_timestamp).toLocaleString()}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
