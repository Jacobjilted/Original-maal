import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowRight,
  AtSign,
  Check,
  ChevronLeft,
  ChevronRight,
  Phone,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiFetch, formatMoney } from '../lib/api';
import { BlogPost, Product } from '../types';
import { ProductCard, SEOHead, SmartImage } from '../components/SEOHead';

const HERO_SLIDES = [
  {
    slug: 'toocki-fast-charge-adapter',
    shortLabel: 'Toocki GaN 33W',
    kicker: 'GaN 33W Digital Display · Type-C 30W Max + USB-A 20W Max',
    headline: 'Real-Time 33W GaN Fast Power',
    description:
      '100% genuine white Toocki GaN 33W power adapter featuring a live LED wattage display, dual USB-A (20W) and Type-C (30W PD) ports, 4.88mm snug-fit plug, and factory-sealed retail pouch.',
    primaryImage: '/src/assets/images/toocki_gan33w_studio_main_1793787319789.jpg',
    primaryAlt:
      'White Toocki Original GaN 33W Digital Display Fast-Charge Power Adapter on pastel sky-blue and lavender studio pedestal',
    secondaryImage: '/src/assets/images/toocki_gan33w_pouch_top_ports_1793787796046.jpg',
    secondaryAlt:
      'Authentic Toocki white and orange retail pouch beside upright white Toocki GaN 33W top-port digital display wall adapter',
    fallbackTitle: 'Toocki Original GaN 33W Digital Display Adapter',
    fallbackPrice: 3000.0,
  },
  {
    slug: 'original-pro-wireless-airpods',
    shortLabel: 'AirPods',
    kicker: '100% Original Audio · Active Noise Cancellation',
    headline: 'Pocket-Sized Pure Wireless Sound',
    description:
      'Instant pairing, rich spatial stereo, and crystal-clear call microphones in an iconic wireless MagSafe charging case. Built for effortless commuting, calls, and all-day listening.',
    primaryImage: '/src/assets/images/hero_original_airpods_1793530181935.jpg',
    primaryAlt:
      'Original Pro Wireless AirPods in open wireless charging case under soft lavender and sky-blue studio lighting',
    secondaryImage: '/src/assets/images/hero_original_cables_1793530183618.jpg',
    secondaryAlt: 'Preview of Original Braided Fast-Charging Cables in pastel studio lighting',
    fallbackTitle: 'Original Pro Wireless AirPods',
    fallbackPrice: 44.0,
  },
  {
    slug: 'original-braided-fast-cables',
    shortLabel: 'Cables',
    kicker: '25,000+ Bend Lifespan · Smart E-Marker PD',
    headline: 'Built Tough for Ultra-Fast Sync & Power',
    description:
      'High-density tangle-free braided cables with precision aluminum connectors. Supports full-speed USB-C Power Delivery and stable data sync without fraying or overheating.',
    primaryImage: '/src/assets/images/hero_original_cables_1793530183618.jpg',
    primaryAlt:
      'Original braided USB-C fast-charging cables coiled cleanly under soft lavender and sky-blue studio lighting',
    secondaryImage: '/src/assets/images/hero_original_adapter_1793530184909.jpg',
    secondaryAlt: 'Preview of Original Fast-Charge Power Adapter in pastel studio lighting',
    fallbackTitle: 'Original Braided Fast-Charging Cables',
    fallbackPrice: 16.0,
  },
  {
    slug: 'original-fast-power-adapter',
    shortLabel: 'Adapter',
    kicker: 'Genuine USB-C PD 3.0 · Smart Thermal Guard',
    headline: 'Rapid Safe Power, Zero Overheating',
    description:
      'Power your phone from 0% to 58% in 30 minutes while protecting long-term battery health. Genuine intelligent voltage regulation in a compact travel-ready wall brick.',
    primaryImage: '/src/assets/images/hero_original_adapter_1793530184909.jpg',
    primaryAlt:
      'Original compact USB-C fast-charge wall power adapter in soft lavender and sky-blue studio lighting',
    secondaryImage: '/src/assets/images/hero_original_powerbank_1793530186132.jpg',
    secondaryAlt: 'Preview of Original Slim Fast-Charge Power Bank in pastel studio lighting',
    fallbackTitle: 'Original Fast-Charge Power Adapter',
    fallbackPrice: 24.0,
  },
  {
    slug: 'original-slim-fast-power-bank',
    shortLabel: 'Power Bank',
    kicker: 'Digital LED Readout · Two-Way USB-C PD',
    headline: 'All-Day Backup Power in Your Pocket',
    description:
      'True rated Grade-A lithium-polymer capacity with an exact 1%–100% LED battery display. Fast-charge your phone, AirPods, and tablet simultaneously anywhere you travel.',
    primaryImage: '/src/assets/images/hero_original_powerbank_1793530186132.jpg',
    primaryAlt:
      'Original slim fast-charge power bank with digital LED display in soft lavender and sky-blue studio lighting',
    secondaryImage: '/src/assets/images/hero_original_speaker_1793530186138.jpg',
    secondaryAlt: 'Preview of Original Portable Bluetooth Speaker in pastel studio lighting',
    fallbackTitle: 'Original Slim Fast-Charge Power Bank',
    fallbackPrice: 36.0,
  },
  {
    slug: 'original-portable-bluetooth-speaker',
    shortLabel: 'Speaker',
    kicker: 'Bluetooth 5.3 · 360° Bass & IPX6 Mesh',
    headline: 'Room-Filling Sound Wherever You Go',
    description:
      'Dual neodymium drivers and deep passive bass radiators wrapped in splash-resistant acoustic fabric. Enjoy 18 hours of wireless music at your desk or outdoors.',
    primaryImage: '/src/assets/images/hero_original_speaker_1793530186138.jpg',
    primaryAlt:
      'Original portable wireless Bluetooth speaker in soft lavender and sky-blue studio lighting',
    secondaryImage: '/src/assets/images/hero_audio_portrait_1793529659037.jpg',
    secondaryAlt: 'Preview of Original Wireless Bluetooth Headphones studio portrait',
    fallbackTitle: 'Original Portable Bluetooth Speaker',
    fallbackPrice: 48.0,
  },
  {
    slug: 'original-wireless-bluetooth-headphones',
    shortLabel: 'Headphones',
    kicker: 'Over-Ear Bluetooth 5.3 · 45h Pure Stamina',
    headline: 'No Wires, Just Pure Sound',
    description:
      'Our original wireless Bluetooth headphones offer a sleek, ergonomic frame and cloud-soft memory earcups. Enjoy total freedom of movement as you listen to your favorite music.',
    primaryImage: '/src/assets/images/hero_audio_portrait_1793529659037.jpg',
    primaryAlt:
      'Side-profile studio portrait wearing Original Wireless Bluetooth Headphones in pastel lavender and sky-blue lighting',
    secondaryImage: '/src/assets/images/hero_audio_closeup_1793529659927.jpg',
    secondaryAlt: 'Close-up studio view of Original Wireless Bluetooth Headphones on pale sky-blue plinth',
    fallbackTitle: 'Original Wireless Bluetooth Headphones',
    fallbackPrice: 38.0,
  },
] as const;

const SLIDE_INTERVAL_MS = 5500;

const COLLECTION_TABS = [
  { id: 'featured', label: 'Featured' },
  { id: 'best_sellers', label: 'Best Sellers' },
  { id: 'new_arrivals', label: 'New Arrivals' },
  { id: 'trending', label: 'Trending' },
  { id: 'special_offers', label: 'Special Offers' },
] as const;

const TESTIMONIALS = [
  {
    quote:
      'Picked up the Original Pro Wireless AirPods and 20W Fast Power Adapter together. Instant pop-up pairing, spotless call mics, and my phone charges to 60% in 30 minutes without warming up.',
    name: 'Usman Tariq',
    role: 'Senior Software Engineer',
    org: 'Systems Studio, Lahore',
    metric: '30h MagSafe Case Stamina',
  },
  {
    quote:
      'The Original Wireless Bluetooth Headphones are featherlight even during five-hour editing sessions, and checking out via Cash on Delivery took under a minute with live tracking.',
    name: 'Ayesha Siddiqui',
    role: 'Product Designer',
    org: 'PixelCraft Studio, Karachi',
    metric: '45h Wireless Battery Life',
  },
  {
    quote:
      'Confirmed laptop PD wattage on WhatsApp (+92 315 5768121) in three minutes. The Original Slim Power Bank and braided 100W USB-C cable have been rock-solid on every road trip.',
    name: 'Bilal Khan',
    role: 'Operations Lead',
    org: 'Nexa Logistics, Islamabad',
    metric: '100% Genuine PD Hardware',
  },
];

export function HomePage() {
  const { settings, categories, addToCart, notify } = useStore();
  const navigate = useNavigate();
  const prefersReducedMotion = useReducedMotion();
  const [activeSlideIndex, setActiveSlideIndex] = useState(0);
  const [isHeroPaused, setIsHeroPaused] = useState(false);
  const [activeTab, setActiveTab] = useState<(typeof COLLECTION_TABS)[number]['id']>('featured');
  const [allProducts, setAllProducts] = useState<Product[]>([]);
  const [latestPosts, setLatestPosts] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [newsletterEmail, setNewsletterEmail] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      apiFetch('/api/store/products?limit=24'),
      apiFetch('/api/store/posts'),
    ])
      .then(([prodRes, postRes]) => {
        if (!active) return;
        setAllProducts(prodRes.products || []);
        setLatestPosts((postRes.posts || []).slice(0, 3));
      })
      .catch((err) => console.error('Homepage load error:', err))
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const displayedProducts = allProducts.filter((p) => {
    if (activeTab === 'featured') return p.isFeatured;
    if (activeTab === 'best_sellers') return p.isBestSeller;
    if (activeTab === 'new_arrivals') return p.isNewArrival;
    if (activeTab === 'trending') return p.isTrending;
    if (activeTab === 'special_offers') return p.discountPercent > 0;
    return true;
  });

  const goToNextSlide = useCallback(() => {
    setActiveSlideIndex((prev) => (prev + 1) % HERO_SLIDES.length);
  }, []);

  const goToPrevSlide = useCallback(() => {
    setActiveSlideIndex((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length);
  }, []);

  useEffect(() => {
    if (isHeroPaused || prefersReducedMotion) return;
    const timer = window.setInterval(goToNextSlide, SLIDE_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [isHeroPaused, prefersReducedMotion, goToNextSlide]);

  const activeSlide = HERO_SLIDES[activeSlideIndex];
  const nextSlide = HERO_SLIDES[(activeSlideIndex + 1) % HERO_SLIDES.length];
  const activeHeroProduct =
    allProducts.find((p) => p.slug === activeSlide.slug) || allProducts[activeSlideIndex] || allProducts[0];
  const nextHeroProduct = allProducts.find((p) => p.slug === nextSlide.slug);
  const firstHeroProduct = allProducts.find((p) => p.slug === HERO_SLIDES[0].slug) || allProducts[0];

  const heroPrimaryImg = activeHeroProduct?.featuredImage || activeSlide.primaryImage;
  const heroPrimaryAlt =
    activeHeroProduct?.images?.find((im) => im.url === heroPrimaryImg)?.altText ||
    activeHeroProduct?.title ||
    activeSlide.primaryAlt;

  const secondaryGalleryImage = activeHeroProduct?.images?.find((im) => im.url && im.url !== heroPrimaryImg);
  const isDualAngleSlide =
    activeSlide.slug === 'toocki-fast-charge-adapter' ||
    activeSlide.slug === 'original-wireless-bluetooth-headphones';

  const heroSecondaryImg = isDualAngleSlide
    ? secondaryGalleryImage?.url || (activeHeroProduct ? heroPrimaryImg : activeSlide.secondaryImage)
    : nextHeroProduct?.featuredImage || activeSlide.secondaryImage;
  const heroSecondaryAlt = isDualAngleSlide
    ? secondaryGalleryImage?.altText || heroPrimaryAlt
    : nextHeroProduct?.title || activeSlide.secondaryAlt;

  const heroOgImage = firstHeroProduct?.featuredImage || HERO_SLIDES[0].primaryImage;
  const heroProductUrl = activeHeroProduct ? `/product/${activeHeroProduct.slug}` : `/product/${activeSlide.slug}`;
  const heroDisplayTitle = activeHeroProduct ? activeHeroProduct.title : activeSlide.fallbackTitle;
  const heroDisplayPrice = activeHeroProduct ? activeHeroProduct.effectivePrice : activeSlide.fallbackPrice;

  const handleHeroAddToCart = () => {
    if (activeHeroProduct) {
      addToCart(activeHeroProduct, 1);
    } else {
      navigate(heroProductUrl);
    }
  };

  const handleCopyCoupon = () => {
    navigator.clipboard?.writeText('WELCOME15');
    setCopiedCode(true);
    notify('Copied coupon WELCOME15 to clipboard', 'success', 'Apply at checkout for 15% off');
    setTimeout(() => setCopiedCode(false), 2500);
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/store/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: newsletterEmail }),
      });
      notify(res.message || 'Subscribed!', 'success');
      setNewsletterEmail('');
    } catch (err: any) {
      notify(err.message || 'Unable to subscribe', 'error');
    }
  };

  return (
    <div>
      <SEOHead
        title={`${settings.storeName} — Original AirPods, Wireless Audio & Fast-Charging Store`}
        description={settings.tagline}
        ogImage={heroOgImage}
        jsonLd={{
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: settings.storeName,
          url: window.location.origin,
          description: settings.tagline,
          contactPoint: {
            '@type': 'ContactPoint',
            telephone: settings.contactPhone,
            contactType: 'customer service',
            email: settings.businessEmail,
          },
        }}
      />

      {/* 1. Rotating Editorial Dual-Card Hero Showcase (6 Authentic Original Maal Products) */}
      <section
        className="bg-gradient-to-br from-[#D6E6F2]/90 via-[#C8ABE6]/30 to-[#FFFFFF] border-b border-[#D6E6F2] overflow-hidden"
        onMouseEnter={() => setIsHeroPaused(true)}
        onMouseLeave={() => setIsHeroPaused(false)}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 sm:gap-10 lg:gap-12 items-stretch">
            {/* Left Column: Dynamic Campaign Copy, CTA, 6-Product Switcher & Store Contact */}
            <div className="lg:col-span-6 flex flex-col justify-between space-y-6 sm:space-y-8">
              <div className="space-y-4 sm:space-y-5 pt-1 lg:pt-4">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs font-medium text-[#1B6B99]">
                  <span className="font-mono tabular-nums font-semibold shrink-0">
                    {String(activeSlideIndex + 1).padStart(2, '0')} / {String(HERO_SLIDES.length).padStart(2, '0')}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{activeSlide.kicker}</span>
                </div>

                <AnimatePresence mode="wait">
                  <motion.div
                    key={activeSlide.slug}
                    initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -8 }}
                    transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                    className="space-y-4"
                  >
                    <h1
                      className="font-display font-bold text-[#132235] tracking-tight leading-[1.06] max-w-xl"
                      style={{ fontSize: 'clamp(1.85rem, 4.3vw, 3.75rem)', textWrap: 'balance' }}
                    >
                      {activeSlide.headline}
                    </h1>

                    <p className="text-sm sm:text-base text-[#132235]/75 leading-relaxed max-w-lg">
                      {activeSlide.description}
                    </p>
                  </motion.div>
                </AnimatePresence>

                <div className="pt-2">
                  <div className="flex flex-wrap items-center gap-3">
                    <Link
                      to={heroProductUrl}
                      className="inline-flex items-center justify-center px-7 py-3.5 text-sm font-semibold bg-[#132235] hover:bg-[#6EB8E1] text-[#FFFFFF] hover:text-[#132235] rounded-xl transition-colors whitespace-nowrap shrink-0 shadow-xs"
                    >
                      Discover More
                    </Link>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={goToPrevSlide}
                        aria-label="Previous hero product"
                        className="w-10 h-10 rounded-xl bg-[#FFFFFF]/85 hover:bg-[#FFFFFF] border border-[#132235]/15 text-[#132235] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={goToNextSlide}
                        aria-label="Next hero product"
                        className="w-10 h-10 rounded-xl bg-[#FFFFFF]/85 hover:bg-[#FFFFFF] border border-[#132235]/15 text-[#132235] flex items-center justify-center transition-colors cursor-pointer shrink-0"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Bottom Store Handle & Live Phone Bar */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 pt-2 sm:pt-4 text-xs sm:text-sm text-[#132235]/80">
                <Link
                  to="/page/contact-us"
                  className="inline-flex items-center gap-2.5 hover:text-[#132235] transition-colors whitespace-nowrap shrink-0"
                >
                  <span className="w-8 h-8 rounded-full bg-[#132235] text-[#FFFFFF] flex items-center justify-center shrink-0">
                    <AtSign className="w-4 h-4" />
                  </span>
                  <span className="font-medium">@originalmaal</span>
                </Link>

                <a
                  href={`tel:${settings.contactPhone.replace(/[^+\d]/g, '')}`}
                  className="inline-flex items-center gap-2.5 hover:text-[#132235] transition-colors whitespace-nowrap shrink-0"
                >
                  <span className="w-8 h-8 rounded-full bg-[#132235] text-[#FFFFFF] flex items-center justify-center shrink-0">
                    <Phone className="w-4 h-4" />
                  </span>
                  <span className="font-mono tabular-nums font-medium">{settings.contactPhone}</span>
                </a>
              </div>
            </div>

            {/* Right Column: Dual Tall Rounded Portrait Frames + Instant Add-to-Cart Bar */}
            <div className="lg:col-span-6 flex flex-col justify-between gap-4 sm:gap-5">
              <div className="grid grid-cols-12 gap-2.5 sm:gap-4 items-stretch">
                {/* Primary Portrait Frame */}
                <div className="col-span-8 sm:col-span-7 relative rounded-2xl sm:rounded-[2rem] border-[1.5px] border-[#132235]/80 overflow-hidden bg-[#D6E6F2] aspect-[3/4] shadow-xs">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={heroPrimaryImg}
                      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 1.03 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                      className="w-full h-full"
                    >
                      <Link to={heroProductUrl} className="block w-full h-full group">
                        <SmartImage
                          src={heroPrimaryImg}
                          alt={heroPrimaryAlt}
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                      </Link>
                    </motion.div>
                  </AnimatePresence>
                </div>

                {/* Secondary Companion / Next-Slide Preview Frame */}
                <button
                  type="button"
                  onClick={goToNextSlide}
                  aria-label="Advance to next featured product slide"
                  className="col-span-4 sm:col-span-5 relative rounded-2xl sm:rounded-[2rem] border-[1.5px] border-[#132235]/80 overflow-hidden bg-[#C8ABE6]/35 shadow-xs group cursor-pointer text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#132235]"
                >
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={heroSecondaryImg}
                      initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, x: 14 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={prefersReducedMotion ? { opacity: 1 } : { opacity: 0 }}
                      transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                      className="w-full h-full"
                    >
                      <SmartImage
                        src={heroSecondaryImg}
                        alt={heroSecondaryAlt}
                        className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
                      />
                    </motion.div>
                  </AnimatePresence>
                </button>
              </div>

              {/* Contiguous Product Title, Price & Add to Cart Strip + Rotating Progress Rule */}
              <div className="space-y-3 pt-1">
                <div className="flex flex-wrap min-[350px]:flex-nowrap items-center justify-between gap-3 sm:gap-4">
                  <div className="min-w-0 flex-1">
                    <Link
                      to={heroProductUrl}
                      className="block text-sm font-medium text-[#132235]/80 hover:text-[#1B6B99] transition-colors truncate"
                    >
                      {heroDisplayTitle}
                    </Link>
                    <div className="flex items-baseline gap-2.5 mt-0.5 font-mono tabular-nums">
                      <span className="text-lg sm:text-2xl font-bold text-[#132235]">
                        {formatMoney(heroDisplayPrice, settings.currencySymbol)}
                      </span>
                      {activeHeroProduct && activeHeroProduct.regularPrice > activeHeroProduct.effectivePrice && (
                        <span className="text-xs text-[#132235]/50 line-through">
                          {formatMoney(activeHeroProduct.regularPrice, settings.currencySymbol)}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleHeroAddToCart}
                    className="px-4 sm:px-6 py-2.5 sm:py-3 bg-[#132235] hover:bg-[#6EB8E1] text-[#FFFFFF] hover:text-[#132235] text-xs sm:text-sm font-semibold rounded-xl transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
                  >
                    Add to Cart
                  </button>
                </div>

                {/* Animated Hairline Slider Progress Rule */}
                <div className="h-[2px] w-full bg-[#132235]/15 rounded-full overflow-hidden">
                  <motion.div
                    key={`${activeSlideIndex}-${isHeroPaused}`}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: isHeroPaused || prefersReducedMotion ? 0.35 : 1 }}
                    transition={
                      isHeroPaused || prefersReducedMotion
                        ? { duration: 0.2 }
                        : { duration: SLIDE_INTERVAL_MS / 1000, ease: 'linear' }
                    }
                    className="h-full w-full bg-[#132235] origin-left"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* Full-Width 4-Column Trust & Fulfillment Strip Below Hero */}
          <div className="grid grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mt-8 sm:mt-10 pt-6 sm:pt-8 border-t border-[#132235]/10 text-sm">
            <div className="flex items-start gap-3">
              <Truck className="w-5 h-5 text-[#1B6B99] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#132235]">Same-Day Tracked Dispatch</p>
                <p className="text-xs text-slate-600 mt-0.5">Complimentary courier shipping over $75</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="w-5 h-5 text-[#1B6B99] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#132235]">100% Genuine Original Gear</p>
                <p className="text-xs text-slate-600 mt-0.5">Verified hardware &amp; battery-safe protection</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <RefreshCw className="w-5 h-5 text-[#1B6B99] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#132235]">30-Day Replacement Guarantee</p>
                <p className="text-xs text-slate-600 mt-0.5">Hassle-free returns &amp; warranty coverage</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-[#1B6B99] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#132235]">Cash on Delivery &amp; Bank Transfer</p>
                <p className="text-xs text-slate-600 mt-0.5">Fast guest checkout + WhatsApp ordering</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Interactive Collection Showcase (Featured / Best Sellers / New / Trending / Offers) */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 sm:gap-6 mb-8 sm:mb-10">
          <div>
            <p className="text-xs font-semibold text-[#1B6B99] mb-1">100% Genuine Catalog</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#132235]">
              Original Audio &amp; Fast-Charging Lineup
            </h2>
          </div>

          {/* Interactive Segmented Filter Controls */}
          <div className="flex items-center gap-1 p-1 bg-[#D6E6F2]/75 rounded-xl border border-[#6EB8E1]/25 overflow-x-auto max-w-full scrollbar-none">
            {COLLECTION_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-[#FFFFFF] text-[#132235] shadow-xs'
                    : 'text-[#132235]/70 hover:text-[#132235]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="border border-slate-200 rounded-2xl overflow-hidden animate-pulse">
                <div className="aspect-[4/3] bg-slate-200" />
                <div className="p-5 space-y-3">
                  <div className="h-3 bg-slate-200 rounded w-1/3" />
                  <div className="h-5 bg-slate-200 rounded w-3/4" />
                  <div className="h-3 bg-slate-200 rounded w-full" />
                  <div className="h-8 bg-slate-200 rounded w-1/2 mt-4" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {(displayedProducts.length > 0 ? displayedProducts : allProducts).slice(0, 9).map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}
      </section>

      {/* 3. Category-Based Department Spotlights + Promotional Discount Banner */}
      <section className="bg-[#D6E6F2]/45 border-y border-[#D6E6F2] py-12 sm:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-9 sm:space-y-12">
          <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
            <div>
              <p className="text-xs font-semibold text-[#1B6B99] mb-1">Shop by Category</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#132235]">
                Explore Original Tech Departments
              </h2>
            </div>
            <Link
              to="/shop"
              className="text-sm font-semibold text-[#1B6B99] hover:text-[#132235] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
            >
              Browse All <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 min-[460px]:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {categories.map((cat) => (
              <Link
                key={cat.id}
                to={`/category/${cat.slug}`}
                className="group relative rounded-2xl overflow-hidden bg-[#132235] aspect-[4/3] flex items-end p-5 border border-[#6EB8E1]/30"
              >
                <SmartImage
                  src={cat.image_url}
                  alt={cat.name}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 opacity-90"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#132235]/85 via-[#132235]/35 to-transparent" />
                <div className="relative text-[#FFFFFF]">
                  <p className="text-xs text-[#D6E6F2] font-mono tabular-nums">
                    {cat.product_count ?? 0} Products
                  </p>
                  <h3 className="font-display text-lg font-bold mt-0.5 group-hover:text-[#C8ABE6] transition-colors">
                    {cat.name}
                  </h3>
                </div>
              </Link>
            ))}
          </div>

          {/* Promotional Sales & Coupon Banner */}
          <div className="rounded-2xl bg-gradient-to-r from-[#C8ABE6]/75 via-[#D6E6F2] to-[#6EB8E1]/75 border border-[#6EB8E1]/45 text-[#132235] p-5 sm:p-8 lg:p-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-5 sm:gap-6">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-semibold text-[#1B6B99]">
                Welcome Offer · Genuine Original Accessories
              </p>
              <h3 className="font-display text-xl sm:text-3xl font-bold text-[#132235]">
                Take 15% Off Your First Original Maal Order Over $25
              </h3>
              <p className="text-sm text-[#132235]/80">
                Bundle original AirPods, wireless Bluetooth headphones, portable speakers, fast adapters, power banks, or braided cables and apply your welcome code at checkout.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto shrink-0">
              <button
                type="button"
                onClick={handleCopyCoupon}
                className="w-full sm:w-auto justify-center px-5 py-3 rounded-xl bg-[#FFFFFF] border border-[#6EB8E1]/50 text-[#132235] font-mono text-sm font-bold inline-flex items-center gap-2 hover:bg-[#D6E6F2] transition-colors cursor-pointer shadow-xs"
              >
                {copiedCode ? <Check className="w-4 h-4 text-emerald-600" /> : null}
                {copiedCode ? 'COPIED: WELCOME15' : 'CODE: WELCOME15'}
              </button>
              <Link
                to="/shop"
                className="w-full sm:w-auto text-center px-5 py-3 rounded-xl bg-[#6EB8E1] hover:bg-[#FFFFFF] text-[#132235] text-sm font-bold transition-colors whitespace-nowrap shadow-xs"
              >
                Redeem Now
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Attributable Customer Testimonials & Latest CMS Editorial Journal */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-14 sm:space-y-20">
        {/* Testimonials */}
        <div>
          <div className="mb-10">
            <p className="text-xs font-semibold text-[#1B6B99] mb-1">Verified Customer Reviews</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#132235]">
              Trusted for Genuine Sound &amp; Fast-Charging Reliability
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {TESTIMONIALS.map((t) => (
              <div
                key={t.name}
                className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-6 flex flex-col justify-between space-y-5 hover:border-[#C8ABE6] transition-colors"
              >
                <div className="space-y-3">
                  <p className="text-xs font-mono font-semibold text-[#1B6B99]">{t.metric}</p>
                  <p className="text-sm text-slate-700 leading-relaxed">“{t.quote}”</p>
                </div>
                <div className="pt-4 border-t border-[#D6E6F2] text-xs">
                  <p className="font-semibold text-[#132235]">{t.name}</p>
                  <p className="text-slate-500 mt-0.5">
                    {t.role} · {t.org}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Latest Blog Posts from Tiptap CMS */}
        {latestPosts.length > 0 && (
          <div>
            <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4 mb-8 sm:mb-10">
              <div>
                <p className="text-xs font-semibold text-[#1B6B99] mb-1">From the Editorial CMS</p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#132235]">
                  The Original Maal Journal
                </h2>
              </div>
              <Link
                to="/blog"
                className="text-sm font-semibold text-[#1B6B99] hover:text-[#132235] inline-flex items-center gap-1 whitespace-nowrap shrink-0"
              >
                All Articles <ArrowRight className="w-4 h-4" />
              </Link>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
              {latestPosts.map((post) => (
                <article
                  key={post.id}
                  className="group bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl overflow-hidden flex flex-col hover:border-[#6EB8E1] hover:shadow-lg hover:shadow-[#6EB8E1]/15 transition-all"
                >
                  <Link to={`/blog/${post.slug}`} className="aspect-[16/10] bg-[#D6E6F2]/40 overflow-hidden block">
                    <SmartImage
                      src={post.featured_image_url}
                      alt={post.featured_image_alt || post.title}
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </Link>
                  <div className="p-5 flex flex-col flex-1">
                    <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                      <span>{post.category_name || 'Editorial'}</span>
                      <span aria-hidden="true">·</span>
                      <span>{post.author_name}</span>
                    </div>
                    <Link
                      to={`/blog/${post.slug}`}
                      className="font-display text-lg font-bold text-[#132235] group-hover:text-[#1B6B99] transition-colors line-clamp-2 mb-2"
                    >
                      {post.title}
                    </Link>
                    <p className="text-xs text-slate-600 line-clamp-2 flex-1">{post.excerpt}</p>
                    <Link
                      to={`/blog/${post.slug}`}
                      className="text-xs font-semibold text-[#1B6B99] mt-4 inline-flex items-center gap-1"
                    >
                      Read Guide <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}

        {/* Newsletter Dispatch Capture */}
        <div className="bg-[#D6E6F2]/75 border border-[#6EB8E1]/45 text-[#132235] rounded-2xl p-5 sm:p-8 lg:p-12 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6 sm:gap-8">
          <div className="max-w-xl space-y-2">
            <p className="text-xs font-semibold text-[#1B6B99]">Original Maal Product Updates</p>
            <h3 className="font-display text-xl sm:text-2xl font-bold text-[#132235]">
              Early Access to Restocks &amp; Bundle Offers
            </h3>
            <p className="text-sm text-slate-600">
              Zero spam—get notified first when fresh batches of original AirPods, wireless speakers, fast adapters, and power banks arrive.
            </p>
          </div>
          <form onSubmit={handleSubscribe} className="w-full lg:w-auto flex flex-col sm:flex-row gap-3">
            <input
              type="email"
              required
              value={newsletterEmail}
              onChange={(e) => setNewsletterEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full sm:w-72 min-w-0 px-4 py-3 text-sm bg-[#FFFFFF] border border-[#6EB8E1]/60 rounded-xl text-[#132235] placeholder:text-slate-400 focus:outline-none focus:border-[#6EB8E1]"
            />
            <button
              type="submit"
              className="px-6 py-3 text-sm font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-xl transition-colors whitespace-nowrap cursor-pointer"
            >
              Join Updates
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
