import React, { useEffect, useId, useState } from 'react';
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
      'Shop 100% genuine AirPods, wireless Bluetooth headphones, portable speakers, original fast-charge power adapters, power banks, and braided cables at Original Maal.';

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
// 1B. Original Maal Gradient Vector Wordmark Logo (No Leading Favicon / Icon)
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
  const rawId = useId();
  const gradId = `om_wordmark_${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const resolvedName = (storeName || name || 'Original Maal').trim() || 'Original Maal';
  const isDefaultName = resolvedName.toLowerCase() === 'original maal';

  const svgHeightClass =
    size === 'sm'
      ? 'h-[12px] min-[360px]:h-[14px] sm:h-[16px]'
      : size === 'lg'
      ? 'h-[18px] min-[380px]:h-[21px] sm:h-[25px]'
      : 'h-[12px] min-[360px]:h-[14px] min-[410px]:h-[16px] sm:h-[20px] md:h-[22px]';

  const fallbackTextSize =
    size === 'sm' ? 'text-sm sm:text-base' : size === 'lg' ? 'text-xl sm:text-2xl' : 'text-base sm:text-xl';

  return (
    <span className={`inline-flex flex-col justify-center whitespace-nowrap shrink-0 select-none ${className}`}>
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={resolvedName}
          referrerPolicy="no-referrer"
          className={`${svgHeightClass} w-auto max-w-[46vw] sm:max-w-none object-contain`}
        />
      ) : isDefaultName ? (
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 297 29"
          fill="none"
          role="img"
          aria-label={resolvedName}
          className={`${svgHeightClass} w-auto block shrink-0`}
        >
          {/* O */}
          <path
            fillRule="evenodd"
            clipRule="evenodd"
            d="M13.92 0.32C21.61 0.32 27.84 6.55 27.84 14.24C27.84 21.93 21.61 28.16 13.92 28.16C6.23 28.16 0 21.93 0 14.24C0 6.55 6.23 0.32 13.92 0.32ZM13.92 4.22C8.39 4.22 3.90 8.71 3.90 14.24C3.90 19.77 8.39 24.26 13.92 24.26C19.45 24.26 23.94 19.77 23.94 14.24C23.94 8.71 19.45 4.22 13.92 4.22Z"
            fill={`url(#${gradId})`}
          />
          {/* R (stencil inner return) */}
          <path
            d="M32.40 0.65H43.60C48.45 0.65 51.85 3.85 51.85 8.80C51.85 12.75 49.65 15.65 46.15 16.58L52.85 27.83H48.30L41.95 16.95H38.55V13.07H43.40C46.20 13.07 47.95 11.42 47.95 8.80C47.95 6.18 46.20 4.53 43.40 4.53H36.30V27.83H32.40V0.65Z"
            fill={`url(#${gradId})`}
          />
          {/* I */}
          <path d="M57.65 27.83V0.65H61.53V27.83H57.65Z" fill={`url(#${gradId})`} />
          {/* G (detached crossbar matching Vector.svg) */}
          <path
            d="M88.839 18.552H92.872C91.222 24.129 86.404 28.155 80.219 28.155C72.530 28.155 66.300 21.925 66.300 14.236C66.300 6.547 72.530 0.316 80.219 0.316C85.724 0.316 89.928 3.392 92.238 7.920L88.311 9.055C86.773 6.144 83.863 4.197 80.219 4.197C74.675 4.197 70.187 8.685 70.187 14.229C70.187 19.773 74.675 24.261 80.219 24.261C84.457 24.274 87.499 21.912 88.839 18.552ZM93.485 14.242C93.485 15.127 93.406 15.991 93.268 16.830H79.249V12.949L93.406 12.988C93.446 13.351 93.485 13.794 93.485 14.242Z"
            fill={`url(#${gradId})`}
          />
          {/* I */}
          <path d="M98.20 27.83V0.65H102.08V27.83H98.20Z" fill={`url(#${gradId})`} />
          {/* N */}
          <path
            d="M107.48 27.83V0.65H111.35L125.58 20.95V0.65H129.48V27.83H125.61L111.38 7.53V27.83H107.48Z"
            fill={`url(#${gradId})`}
          />
          {/* A (crossbar-less chevron matching Vector.svg) */}
          <path
            d="M158.459 27.832H154.248L151.621 22.004H151.608L145.516 8.573L139.424 22.004H139.411L136.784 27.832H132.580L145.523 0L158.459 27.832Z"
            fill={`url(#${gradId})`}
          />
          {/* L (architectural stencil cut) */}
          <path
            d="M161.56 0.65H165.46V21.70H161.56V0.65ZM161.56 23.95H178.66V27.83H161.56V23.95Z"
            fill={`url(#${gradId})`}
          />
          {/* M */}
          <path
            d="M192.66 27.83V0.65H196.81L206.36 15.85L215.91 0.65H220.06V27.83H216.16V7.65L206.36 23.25L196.56 7.65V27.83H192.66Z"
            fill={`url(#${gradId})`}
          />
          {/* A */}
          <path
            d="M249.039 27.832H244.828L242.201 22.004H242.188L236.096 8.573L230.004 22.004H229.991L227.364 27.832H223.160L236.103 0L249.039 27.832Z"
            fill={`url(#${gradId})`}
          />
          {/* A */}
          <path
            d="M276.319 27.832H272.108L269.481 22.004H269.468L263.376 8.573L257.284 22.004H257.271L254.644 27.832H250.440L263.383 0L276.319 27.832Z"
            fill={`url(#${gradId})`}
          />
          {/* L (architectural stencil cut) */}
          <path
            d="M279.42 0.65H283.32V21.70H279.42V0.65ZM279.42 23.95H296.52V27.83H279.42V23.95Z"
            fill={`url(#${gradId})`}
          />
          <defs>
            <linearGradient
              id={gradId}
              x1="0"
              y1="14.5"
              x2="296.52"
              y2="14.5"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0" stopColor="#885EC4" />
              <stop offset="0.35" stopColor="#B48FE2" />
              <stop offset="0.68" stopColor="#6EB8E1" />
              <stop offset="1" stopColor="#247FB8" />
            </linearGradient>
          </defs>
        </svg>
      ) : (
        <span
          className={`font-display ${fallbackTextSize} font-bold uppercase tracking-wider bg-gradient-to-r from-[#885EC4] via-[#6EB8E1] to-[#247FB8] bg-clip-text text-transparent`}
        >
          {resolvedName}
        </span>
      )}
      {subtitle && <span className="text-[11px] font-medium text-[#132235]/65 mt-0.5">{subtitle}</span>}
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

      <div className="flex flex-col flex-1 p-4 sm:p-5 min-w-0">
        {/* Clean unboxed metadata with typographic separator */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-slate-500 mb-1.5 min-w-0">
          <span className="truncate max-w-[14ch] sm:max-w-none">{product.categoryName}</span>
          {product.ratingAvg > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 tabular-nums text-[#132235] font-medium shrink-0">
                <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                {product.ratingAvg.toFixed(1)}
              </span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span className={`${product.inStock ? 'text-emerald-700 font-medium' : 'text-rose-600 font-medium'} shrink-0`}>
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

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-[#D6E6F2]/70 mt-auto">
          <div className="flex items-baseline gap-2 font-mono tabular-nums min-w-0">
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
            className="inline-flex items-center gap-1.5 px-3 sm:px-3.5 py-2 text-xs font-bold rounded-lg bg-[#6EB8E1] text-[#132235] hover:bg-[#C8ABE6] disabled:bg-[#D6E6F2]/60 disabled:text-slate-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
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
    <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 sm:p-6 space-y-5 sm:space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium text-slate-500">Current Fulfillment Status</p>
          <div className="flex items-center gap-2.5 mt-1">
            {isTerminated ? (
              <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
            ) : (
              <Truck className="w-5 h-5 text-[#1B6B99] shrink-0" />
            )}
            <h3 className="text-base sm:text-lg font-bold text-[#132235]">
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
          <div className="text-left sm:text-right space-y-1 min-w-0">
            {shipment.estimatedDeliveryDate && status !== 'delivered' && (
              <div className="text-xs sm:text-sm font-semibold text-[#132235] flex flex-wrap sm:justify-end gap-x-2">
                <span>
                  Estimated Delivery:{' '}
                  <span className="text-[#1B6B99] font-mono tabular-nums">
                    {new Date(shipment.estimatedDeliveryDate).toLocaleDateString()}
                  </span>
                </span>
                {shipment.remainingDays !== null && shipment.remainingDays !== undefined && (
                  <span className="text-xs font-medium text-emerald-700">
                    ({shipment.remainingDays === 0 ? 'Arriving today' : `${shipment.remainingDays}d remaining`})
                  </span>
                )}
              </div>
            )}
            {shipment.shippingProvider && (
              <p className="text-xs text-slate-600 break-words">
                Carrier: <span className="font-medium text-[#132235]">{shipment.shippingProvider}</span>
                {shipment.trackingNumber && (
                  <>
                    {' · '}Tracking:{' '}
                    {shipment.trackingUrl ? (
                      <a
                        href={shipment.trackingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-mono font-semibold text-[#1B6B99] underline break-all"
                      >
                        {shipment.trackingNumber}
                      </a>
                    ) : (
                      <span className="font-mono font-semibold text-[#132235] break-all">{shipment.trackingNumber}</span>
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

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5 sm:gap-3">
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
