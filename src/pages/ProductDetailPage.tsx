import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Check,
  ChevronDown,
  Heart,
  MessageCircle,
  Minus,
  Plus,
  Share2,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  Zap,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiFetch, buildWhatsAppChatUrl, formatMoney } from '../lib/api';
import { Product, ProductVariation } from '../types';
import { ProductCard, SEOHead, SmartImage } from '../components/SEOHead';

export function ProductDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { settings, user, addToCart, wishlistIds, toggleWishlist, notify } = useStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [upsellProducts, setUpsellProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const [selectedImage, setSelectedImage] = useState('');
  const [selectedVariation, setSelectedVariation] = useState<ProductVariation | null>(null);
  const [quantity, setQuantity] = useState(1);
  const [openSections, setOpenSections] = useState<Record<'description' | 'specs' | 'shipping' | 'reviews', boolean>>({
    description: true,
    specs: false,
    shipping: false,
    reviews: false,
  });

  const toggleSection = (key: 'description' | 'specs' | 'shipping' | 'reviews') => {
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const openReviewsAccordion = () => {
    setOpenSections((prev) => ({ ...prev, reviews: true }));
    setTimeout(() => {
      document.getElementById('pdp-accordion-reviews')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  // Review submission state
  const [revName, setRevName] = useState('');
  const [revRating, setRevRating] = useState(5);
  const [revTitle, setRevTitle] = useState('');
  const [revComment, setRevComment] = useState('');
  const [submittingReview, setSubmittingReview] = useState(false);

  const loadProduct = async (targetSlug: string) => {
    setLoading(true);
    try {
      const data = await apiFetch(`/api/store/products/${targetSlug}`);
      const p: Product = data.product;
      setProduct(p);
      setReviews(data.reviews || []);
      setRelatedProducts(data.relatedProducts || []);
      setUpsellProducts([...(data.upsellProducts || []), ...(data.crossSellProducts || [])]);
      setSelectedImage(p.featuredImage || p.images[0]?.url || '');
      setSelectedVariation(p.productType === 'variable' && p.variations.length > 0 ? p.variations[0] : null);
      setQuantity(1);
    } catch {
      setProduct(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (slug) {
      loadProduct(slug);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, [slug]);

  if (loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 lg:grid-cols-12 gap-10 animate-pulse">
        <div className="lg:col-span-7 aspect-[4/3] bg-slate-200 rounded-2xl" />
        <div className="lg:col-span-5 space-y-4">
          <div className="h-4 bg-slate-200 rounded w-1/3" />
          <div className="h-8 bg-slate-200 rounded w-4/5" />
          <div className="h-6 bg-slate-200 rounded w-1/4" />
          <div className="h-24 bg-slate-200 rounded w-full" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-display text-2xl font-bold text-[#132235]">Product Not Found</h1>
        <p className="text-sm text-slate-500">This item may have been archived or moved.</p>
        <Link to="/shop" className="inline-block px-5 py-2.5 text-xs font-bold bg-[#6EB8E1] text-[#132235] rounded-xl">
          Return to Catalog
        </Link>
      </div>
    );
  }

  const activeRegularPrice = selectedVariation ? selectedVariation.regularPrice : product.regularPrice;
  const activeSalePrice = selectedVariation ? selectedVariation.salePrice : product.salePrice;
  const displayPrice =
    activeSalePrice !== null && activeSalePrice < activeRegularPrice ? activeSalePrice : activeRegularPrice;
  const discountPct =
    activeSalePrice !== null && activeRegularPrice > 0 && activeSalePrice < activeRegularPrice
      ? Math.round(((activeRegularPrice - activeSalePrice) / activeRegularPrice) * 100)
      : 0;
  const activeSku = selectedVariation ? selectedVariation.sku : product.sku;
  const activeStock = selectedVariation ? selectedVariation.stockQuantity : product.stockQuantity;
  const isAvailable = activeStock > 0;
  const isWished = wishlistIds.includes(product.id);

  const variationText = selectedVariation
    ? Object.entries(selectedVariation.attributes)
        .map(([k, v]) => `${k}: ${v}`)
        .join(', ')
    : '';

  const productPageUrl = `${window.location.origin}/product/${product.slug}`;

  const whatsAppInquiryUrl = buildWhatsAppChatUrl(
    settings.whatsappNumber,
    `Hello ${settings.storeName}! I would like to inquire / place a WhatsApp order:\n` +
      `• Product: ${product.title}\n` +
      (variationText ? `• Option: ${variationText}\n` : '') +
      `• SKU: ${activeSku}\n` +
      `• Quantity: ${quantity}\n` +
      `• Unit Price: ${formatMoney(displayPrice, settings.currencySymbol)}\n` +
      `• Link: ${productPageUrl}`
  );

  const handleBuyNow = () => {
    addToCart(product, quantity, selectedVariation, false);
    navigate('/checkout');
  };

  const handleShare = () => {
    navigator.clipboard?.writeText(productPageUrl);
    notify('Product link copied to clipboard', 'info', productPageUrl);
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingReview(true);
    try {
      await apiFetch(`/api/store/products/${product.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({
          reviewerName: revName || user?.fullName || 'Verified Shopper',
          rating: revRating,
          title: revTitle,
          comment: revComment,
        }),
      });
      notify('Thank you! Your review is now live.', 'success');
      setRevTitle('');
      setRevComment('');
      if (slug) loadProduct(slug);
    } catch (err: any) {
      notify(err.message || 'Could not submit review', 'error');
    } finally {
      setSubmittingReview(false);
    }
  };

  const schemaJsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: window.location.origin },
        { '@type': 'ListItem', position: 2, name: product.categoryName, item: `${window.location.origin}/category/${product.categorySlug}` },
        { '@type': 'ListItem', position: 3, name: product.title, item: productPageUrl },
      ],
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Product',
      name: product.title,
      sku: activeSku,
      description: product.shortDescription,
      image: selectedImage.startsWith('http') ? selectedImage : `${window.location.origin}${selectedImage}`,
      offers: {
        '@type': 'Offer',
        priceCurrency: settings.currencyCode,
        price: displayPrice,
        availability: isAvailable ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
        url: productPageUrl,
      },
      ...(product.reviewCount > 0
        ? {
            aggregateRating: {
              '@type': 'AggregateRating',
              ratingValue: product.ratingAvg,
              reviewCount: product.reviewCount,
            },
          }
        : {}),
    },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-10 sm:space-y-16">
      <SEOHead
        title={product.seoTitle || `${product.title} — ${settings.storeName}`}
        description={product.metaDescription || product.shortDescription}
        canonicalUrl={product.canonicalUrl || productPageUrl}
        ogImage={product.ogImageUrl || product.featuredImage}
        ogType="product"
        jsonLd={schemaJsonLd}
      />

      {/* Breadcrumbs */}
      <nav className="text-xs text-slate-500 flex flex-wrap items-center gap-1.5">
        <Link to="/" className="hover:text-slate-900">
          Home
        </Link>
        <span>/</span>
        <Link to="/shop" className="hover:text-slate-900">
          Shop
        </Link>
        {product.categorySlug && (
          <>
            <span>/</span>
            <Link to={`/category/${product.categorySlug}`} className="hover:text-slate-900">
              {product.categoryName}
            </Link>
          </>
        )}
        <span>/</span>
        <span className="text-slate-900 font-medium truncate max-w-[180px] sm:max-w-none">{product.title}</span>
      </nav>

      {/* Main Split PDP: Sticky Gallery Left + Contiguous Purchase Module Right */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-10 items-start">
        <div className="lg:col-span-7 space-y-4 lg:sticky lg:top-24">
          <div className="aspect-[4/3] rounded-2xl overflow-hidden bg-[#D6E6F2]/40 border border-[#D6E6F2]">
            <SmartImage src={selectedImage} alt={product.title} className="w-full h-full object-cover" />
          </div>

          {product.images.length > 1 && (
            <div className="flex items-center gap-3 overflow-x-auto pb-1">
              {product.images.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedImage(img.url)}
                  className={`w-20 h-20 rounded-xl overflow-hidden border-2 shrink-0 transition-all cursor-pointer ${
                    selectedImage === img.url ? 'border-[#6EB8E1]' : 'border-[#D6E6F2] opacity-75 hover:opacity-100'
                  }`}
                >
                  <SmartImage src={img.url} alt={img.altText} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Contiguous Purchase Module */}
        <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 sm:p-7 space-y-5 sm:space-y-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <Link to={`/category/${product.categorySlug}`} className="font-semibold text-[#1B6B99] hover:underline">
                {product.categoryName}
              </Link>
              <span aria-hidden="true">·</span>
              <span className="font-mono">SKU: {activeSku}</span>
              {product.reviewCount > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={openReviewsAccordion}
                    className="inline-flex items-center gap-1 font-medium text-[#132235] hover:underline cursor-pointer"
                  >
                    <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                    {product.ratingAvg.toFixed(1)} ({product.reviewCount})
                  </button>
                </>
              )}
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#132235] leading-tight">
              {product.title}
            </h1>

            <p className="text-sm text-slate-600 leading-relaxed">{product.shortDescription}</p>
          </div>

          {/* Pricing & Availability */}
          <div className="py-4 border-y border-[#D6E6F2] flex flex-wrap items-baseline justify-between gap-2 sm:gap-4">
            <div className="flex flex-wrap items-baseline gap-2.5 font-mono tabular-nums">
              <span className="text-2xl font-bold text-[#132235]">
                {formatMoney(displayPrice, settings.currencySymbol)}
              </span>
              {activeSalePrice !== null && activeSalePrice < activeRegularPrice && (
                <>
                  <span className="text-sm text-slate-400 line-through">
                    {formatMoney(activeRegularPrice, settings.currencySymbol)}
                  </span>
                  <span className="text-xs font-bold px-2 py-0.5 rounded bg-[#C8ABE6]/50 text-[#132235]">
                    Save {discountPct}%
                  </span>
                </>
              )}
            </div>

            <div className="text-xs font-semibold">
              {isAvailable ? (
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <Check className="w-3.5 h-3.5" />
                  In Stock ({activeStock} available)
                </span>
              ) : (
                <span className="text-rose-600">Out of Stock</span>
              )}
            </div>
          </div>

          {/* Product Variations Selector */}
          {product.productType === 'variable' && product.variations.length > 0 && (
            <div className="space-y-2.5">
              <p className="text-xs font-semibold text-[#132235]">Select Configuration</p>
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2.5">
                {product.variations.map((v) => {
                  const label = Object.entries(v.attributes)
                    .map(([k, val]) => `${k}: ${val}`)
                    .join(' / ');
                  const isSelected = selectedVariation?.id === v.id;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariation(v);
                        if (v.imageUrl) setSelectedImage(v.imageUrl);
                        setQuantity(1);
                      }}
                      className={`p-3 rounded-xl border text-left transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-[#6EB8E1] bg-[#D6E6F2]/65'
                          : 'border-[#D6E6F2] hover:border-[#6EB8E1]/60 bg-[#FFFFFF]'
                      }`}
                    >
                      <p className="text-xs font-semibold text-[#132235]">{label}</p>
                      <p className="text-[11px] font-mono text-slate-500 mt-0.5 tabular-nums">
                        {formatMoney(v.salePrice ?? v.regularPrice, settings.currencySymbol)} · {v.stockQuantity} left
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity & Primary Purchase Actions */}
          <div className="space-y-3">
            <div className="flex items-center gap-2.5 sm:gap-3">
              <div className="inline-flex items-center border border-[#D6E6F2] bg-[#FFFFFF] rounded-xl h-11 shrink-0">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="px-2.5 sm:px-3 text-slate-600 hover:text-[#132235] cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-2.5 sm:px-3 text-sm font-mono font-semibold tabular-nums">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(Math.max(1, activeStock), q + 1))}
                  aria-label="Increase quantity"
                  className="px-2.5 sm:px-3 text-slate-600 hover:text-[#132235] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={!isAvailable}
                onClick={() => addToCart(product, quantity, selectedVariation, true)}
                className="flex-1 min-w-0 h-11 px-3 sm:px-5 rounded-xl bg-[#6EB8E1] hover:bg-[#5AA8D6] disabled:bg-[#D6E6F2]/60 disabled:text-slate-400 text-[#132235] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <ShoppingBag className="w-4 h-4 shrink-0" />
                Add to Cart
              </button>
            </div>

            <button
              type="button"
              disabled={!isAvailable}
              onClick={handleBuyNow}
              className="w-full min-h-11 py-2.5 px-4 sm:px-5 rounded-xl bg-[#C8ABE6] hover:bg-[#b895dd] disabled:bg-[#D6E6F2]/60 disabled:text-slate-400 text-[#132235] text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer text-center"
            >
              <Zap className="w-4 h-4 shrink-0" />
              Buy Now — Express Checkout
            </button>

            {/* WhatsApp Inquiry / Ordering Option */}
            <a
              href={whatsAppInquiryUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full min-h-11 py-2.5 px-4 sm:px-5 rounded-xl border border-emerald-600 text-emerald-700 hover:bg-emerald-50 text-xs font-semibold inline-flex items-center justify-center gap-2 text-center transition-colors"
            >
              <MessageCircle className="w-4 h-4 shrink-0" />
              <span>Order or Inquire via WhatsApp (Pre-Filled SKU &amp; Qty)</span>
            </a>

            <div className="flex items-center justify-between pt-2">
              <button
                type="button"
                onClick={() => toggleWishlist(product.id, product.title)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#132235] cursor-pointer"
              >
                <Heart className={`w-4 h-4 ${isWished ? 'fill-[#C8ABE6] text-[#132235]' : ''}`} />
                {isWished ? 'Saved in Wishlist' : 'Add to Wishlist'}
              </button>

              <button
                type="button"
                onClick={handleShare}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#1B6B99] cursor-pointer"
              >
                <Share2 className="w-4 h-4" />
                Share Product
              </button>
            </div>
          </div>

          {/* Shipping & Tags Metadata */}
          <div className="pt-4 border-t border-[#D6E6F2] space-y-2.5 text-xs text-slate-600">
            <div className="flex items-start gap-2">
              <Truck className="w-4 h-4 text-[#1B6B99] shrink-0 mt-0.5" />
              <span>{product.shippingInfo}</span>
            </div>
            <div className="flex items-start gap-2">
              <ShieldCheck className="w-4 h-4 text-[#1B6B99] shrink-0 mt-0.5" />
              <span>30-day returns &amp; 2-year warranty. Secure tokenized checkout.</span>
            </div>
            {product.tags.length > 0 && (
              <p className="text-slate-500 pt-1">
                Tags: <span className="text-[#132235]">{product.tags.join(' · ')}</span>
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Accordion Details: Description, Technical Specs, Shipping, Customer Reviews */}
      <div className="border border-[#D6E6F2] rounded-2xl bg-[#FFFFFF] overflow-hidden divide-y divide-[#D6E6F2]">
        {/* Overview & Craft Accordion */}
        <div>
          <button
            type="button"
            onClick={() => toggleSection('description')}
            aria-expanded={openSections.description}
            className={`w-full flex items-center justify-between gap-4 px-4 sm:px-6 py-4 text-left transition-colors cursor-pointer ${
              openSections.description ? 'bg-[#D6E6F2]/40 text-[#1B6B99]' : 'bg-[#FFFFFF] text-[#132235] hover:bg-[#D6E6F2]/25'
            }`}
          >
            <span className="text-sm sm:text-base font-bold font-display">Overview &amp; Craft</span>
            <ChevronDown
              className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                openSections.description ? 'rotate-180 text-[#1B6B99]' : 'text-slate-500'
              }`}
            />
          </button>
          {openSections.description && (
            <div className="p-4 sm:p-6 lg:p-8 border-t border-[#D6E6F2]/70">
              <div
                className="verve-prose max-w-3xl"
                dangerouslySetInnerHTML={{
                  __html: product.description || `<p>${product.shortDescription}</p>`,
                }}
              />
            </div>
          )}
        </div>

        {/* Specifications Accordion */}
        <div>
          <button
            type="button"
            onClick={() => toggleSection('specs')}
            aria-expanded={openSections.specs}
            className={`w-full flex items-center justify-between gap-4 px-4 sm:px-6 py-4 text-left transition-colors cursor-pointer ${
              openSections.specs ? 'bg-[#D6E6F2]/40 text-[#1B6B99]' : 'bg-[#FFFFFF] text-[#132235] hover:bg-[#D6E6F2]/25'
            }`}
          >
            <span className="text-sm sm:text-base font-bold font-display">
              Specifications ({product.specifications.length})
            </span>
            <ChevronDown
              className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                openSections.specs ? 'rotate-180 text-[#1B6B99]' : 'text-slate-500'
              }`}
            />
          </button>
          {openSections.specs && (
            <div className="p-4 sm:p-6 lg:p-8 border-t border-[#D6E6F2]/70">
              <div className="max-w-2xl overflow-x-auto">
                {product.specifications.length === 0 ? (
                  <p className="text-sm text-slate-500">Standard flagship specification applies.</p>
                ) : (
                  <table className="w-full text-xs sm:text-sm border-collapse">
                    <tbody className="divide-y divide-slate-200">
                      {product.specifications.map((sp, i) => (
                        <tr key={i}>
                          <th className="py-2.5 sm:py-3 pr-3 sm:pr-6 text-left font-semibold text-slate-700 w-2/5 sm:w-1/3 align-top">
                            {sp.label}
                          </th>
                          <td className="py-2.5 sm:py-3 text-slate-900 align-top">{sp.value}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Shipping & Returns Accordion */}
        <div>
          <button
            type="button"
            onClick={() => toggleSection('shipping')}
            aria-expanded={openSections.shipping}
            className={`w-full flex items-center justify-between gap-4 px-4 sm:px-6 py-4 text-left transition-colors cursor-pointer ${
              openSections.shipping ? 'bg-[#D6E6F2]/40 text-[#1B6B99]' : 'bg-[#FFFFFF] text-[#132235] hover:bg-[#D6E6F2]/25'
            }`}
          >
            <span className="text-sm sm:text-base font-bold font-display">Shipping &amp; Returns</span>
            <ChevronDown
              className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                openSections.shipping ? 'rotate-180 text-[#1B6B99]' : 'text-slate-500'
              }`}
            />
          </button>
          {openSections.shipping && (
            <div className="p-4 sm:p-6 lg:p-8 border-t border-[#D6E6F2]/70">
              <div className="max-w-2xl space-y-3 text-sm text-slate-700 leading-relaxed">
                <p>{product.shippingInfo}</p>
                <p>
                  Orders over <strong>$150</strong> qualify automatically for complimentary Standard Insured Courier shipping. Priority Air Express (1–2 business days) and International DHL Worldwide are selectable at checkout.
                </p>
                <p>
                  Every purchase includes 30-day hassle-free returns and exchanges via your Customer Portal.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Customer Reviews Accordion */}
        <div id="pdp-accordion-reviews">
          <button
            type="button"
            onClick={() => toggleSection('reviews')}
            aria-expanded={openSections.reviews}
            className={`w-full flex items-center justify-between gap-4 px-4 sm:px-6 py-4 text-left transition-colors cursor-pointer ${
              openSections.reviews ? 'bg-[#D6E6F2]/40 text-[#1B6B99]' : 'bg-[#FFFFFF] text-[#132235] hover:bg-[#D6E6F2]/25'
            }`}
          >
            <span className="text-sm sm:text-base font-bold font-display">
              Customer Reviews ({reviews.length})
            </span>
            <ChevronDown
              className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                openSections.reviews ? 'rotate-180 text-[#1B6B99]' : 'text-slate-500'
              }`}
            />
          </button>
          {openSections.reviews && (
            <div className="p-4 sm:p-6 lg:p-8 border-t border-[#D6E6F2]/70">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
                <div className="lg:col-span-7 space-y-5">
                  {reviews.length === 0 ? (
                    <p className="text-sm text-slate-500">No reviews yet—be the first to share your experience.</p>
                  ) : (
                    reviews.map((rev) => (
                      <div key={rev.id} className="pb-5 border-b border-slate-100 last:border-none space-y-1.5">
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-semibold text-slate-900">{rev.reviewer_name}</span>
                            {Boolean(rev.is_verified) && (
                              <span className="text-[11px] text-emerald-700 font-medium">· Verified Buyer</span>
                            )}
                          </div>
                          <div className="flex items-center gap-0.5">
                            {Array.from({ length: 5 }, (_, idx) => (
                              <Star
                                key={idx}
                                className={`w-3.5 h-3.5 ${
                                  idx < rev.rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                                }`}
                              />
                            ))}
                          </div>
                        </div>
                        {rev.title && <p className="text-sm font-semibold text-slate-800">{rev.title}</p>}
                        <p className="text-sm text-slate-600 leading-relaxed">{rev.comment}</p>
                      </div>
                    ))
                  )}
                </div>

                <form
                  onSubmit={handleSubmitReview}
                  className="lg:col-span-5 bg-[#D6E6F2]/40 border border-[#D6E6F2] rounded-xl p-4 sm:p-5 space-y-3"
                >
                  <h3 className="font-display text-base font-bold text-[#132235]">Write a Customer Review</h3>
                  <input
                    type="text"
                    required
                    value={revName || user?.fullName || ''}
                    onChange={(e) => setRevName(e.target.value)}
                    placeholder="Your Name"
                    className="w-full px-3.5 py-2 text-xs bg-[#FFFFFF] border border-[#6EB8E1]/40 rounded-lg"
                  />
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-medium text-[#132235]">Rating:</span>
                    {[5, 4, 3, 2, 1].map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setRevRating(r)}
                        className={`px-2.5 py-1 rounded-md font-mono cursor-pointer ${
                          revRating === r ? 'bg-[#6EB8E1] text-[#132235] font-bold' : 'bg-[#FFFFFF] border border-[#D6E6F2]'
                        }`}
                      >
                        {r}★
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={revTitle}
                    onChange={(e) => setRevTitle(e.target.value)}
                    placeholder="Review Headline"
                    className="w-full px-3.5 py-2 text-xs bg-[#FFFFFF] border border-[#6EB8E1]/40 rounded-lg"
                  />
                  <textarea
                    required
                    rows={3}
                    value={revComment}
                    onChange={(e) => setRevComment(e.target.value)}
                    placeholder="Share details on build quality, sizing, or daily experience..."
                    className="w-full px-3.5 py-2 text-xs bg-[#FFFFFF] border border-[#6EB8E1]/40 rounded-lg"
                  />
                  <button
                    type="submit"
                    disabled={submittingReview}
                    className="w-full py-2.5 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-lg cursor-pointer"
                  >
                    {submittingReview ? 'Submitting...' : 'Publish Review'}
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Cross-Selling / Upselling Pairing */}
      {upsellProducts.length > 0 && (
        <section className="space-y-6">
          <div>
            <p className="text-xs font-semibold text-[#1B6B99]">Complete the System</p>
            <h2 className="font-display text-2xl font-bold text-[#132235]">
              Frequently Paired Together
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {upsellProducts.slice(0, 3).map((up) => (
              <ProductCard key={up.id} product={up} />
            ))}
          </div>
        </section>
      )}

      {/* Related Products */}
      {relatedProducts.length > 0 && (
        <section className="space-y-6">
          <div>
            <p className="text-xs font-semibold text-[#1B6B99]">Explore More</p>
            <h2 className="font-display text-2xl font-bold text-[#132235]">Related Flagship Objects</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {relatedProducts.slice(0, 3).map((rel) => (
              <ProductCard key={rel.id} product={rel} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
