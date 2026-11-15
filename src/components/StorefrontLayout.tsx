import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  ChevronDown,
  Heart,
  LayoutDashboard,
  Menu,
  MessageCircle,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  User,
  X,
  AlertCircle,
  Info,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiFetch, buildWhatsAppChatUrl, formatMoney } from '../lib/api';
import { BrandLogo, SmartImage } from './SEOHead';

export function StorefrontLayout() {
  const {
    settings,
    categories,
    cmsPages,
    user,
    isStaff,
    cart,
    cartCount,
    cartSubtotal,
    isCartOpen,
    setIsCartOpen,
    updateCartQuantity,
    removeFromCart,
    wishlistIds,
    notify,
  } = useStore();

  const navigate = useNavigate();
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [catDropdownOpen, setCatDropdownOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [footerEmail, setFooterEmail] = useState('');

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearchOpen(false);
    navigate(`/shop?search=${encodeURIComponent(searchQuery.trim())}`);
  };

  const handleNewsletter = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/store/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email: footerEmail }),
      });
      notify(res.message || 'Subscribed to newsletter!', 'success');
      setFooterEmail('');
    } catch (err: any) {
      notify(err.message || 'Subscription failed', 'error');
    }
  };

  const freeShippingThreshold = 75;
  const remainingForFreeShip = Math.max(0, freeShippingThreshold - cartSubtotal);

  const floatingWhatsAppUrl = buildWhatsAppChatUrl(
    settings.whatsappNumber,
    `Hello ${settings.storeName} Concierge! I have a question while browsing your store.`
  );

  const cartWhatsAppUrl = buildWhatsAppChatUrl(
    settings.whatsappNumber,
    `Hello ${settings.storeName}! I would like to inquire/order the following items:\n` +
      cart
        .map(
          (i) =>
            `• ${i.title}${i.variationLabel ? ` (${i.variationLabel})` : ''} [SKU: ${i.sku}] × ${i.quantity} — ${formatMoney(
              i.unitPrice * i.quantity,
              settings.currencySymbol
            )}`
        )
        .join('\n') +
      `\nSubtotal: ${formatMoney(cartSubtotal, settings.currencySymbol)}`
  );

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFFFF] text-[#132235]">
      {/* Slim Dismissible Scrolling Promotional Announcement Ticker */}
      {!bannerDismissed && settings.announcementBarItems.length > 0 && (
        <div className="bg-[#D6E6F2] text-[#132235] border-b border-[#6EB8E1]/35 h-8 sm:h-9 flex items-center justify-between overflow-hidden relative px-3 sm:px-4 text-[11px] sm:text-xs">
          <div className="overflow-hidden flex-1 min-w-0 mr-3 sm:mr-8">
            <div className="animate-maal-marquee items-center gap-10 whitespace-nowrap">
              {[...settings.announcementBarItems, ...settings.announcementBarItems].map((item, idx) => (
                <span key={idx} className="inline-flex items-center gap-10 font-semibold text-[#132235]">
                  <span>{item}</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-[#C8ABE6]" aria-hidden="true" />
                </span>
              ))}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setBannerDismissed(true)}
            aria-label="Dismiss announcement"
            className="text-[#132235]/65 hover:text-[#132235] transition-colors shrink-0 p-1 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Primary Storefront Header (Disciplined 3-Zone Top Bar) */}
      <header className="sticky top-0 z-40 bg-[#FFFFFF]/95 backdrop-blur-md border-b border-[#D6E6F2]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-4 lg:gap-8">
          {/* Zone 1: Brand Logo & Wordmark */}
          <div className="flex items-center gap-2 sm:gap-3 min-w-0 shrink">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="lg:hidden p-1.5 sm:p-2 -ml-1 sm:-ml-2 text-[#132235] hover:bg-[#D6E6F2]/50 rounded-lg cursor-pointer shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <Link to="/" className="min-w-0 shrink">
              <BrandLogo name={settings.storeName} logoUrl={settings.logoUrl} size="md" />
            </Link>
          </div>

          {/* Zone 2: Clean Single-Line Navigation Links */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600">
            <NavLink
              to="/shop"
              className={({ isActive }) =>
                `hover:text-[#132235] transition-colors whitespace-nowrap shrink-0 ${
                  isActive ? 'text-[#1B6B99] font-semibold' : ''
                }`
              }
            >
              Shop All
            </NavLink>

            <div
              className="relative"
              onMouseEnter={() => setCatDropdownOpen(true)}
              onMouseLeave={() => setCatDropdownOpen(false)}
            >
              <button
                type="button"
                onClick={() => setCatDropdownOpen((v) => !v)}
                className="inline-flex items-center gap-1 hover:text-[#132235] transition-colors whitespace-nowrap shrink-0 py-2 cursor-pointer"
              >
                Categories
                <ChevronDown className="w-3.5 h-3.5" />
              </button>

              <AnimatePresence>
                {catDropdownOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    transition={{ duration: 0.14 }}
                    className="absolute left-0 top-full w-64 bg-[#FFFFFF] border border-[#D6E6F2] rounded-xl shadow-xl p-2 z-50"
                  >
                    {categories.map((cat) => (
                      <Link
                        key={cat.id}
                        to={`/category/${cat.slug}`}
                        onClick={() => setCatDropdownOpen(false)}
                        className="flex items-center justify-between px-3 py-2.5 rounded-lg text-sm text-[#132235] hover:bg-[#D6E6F2]/60 hover:text-[#1B6B99] transition-colors"
                      >
                        <span className="font-medium">{cat.name}</span>
                        <span className="text-xs font-mono text-slate-500 tabular-nums">
                          {cat.product_count ?? ''}
                        </span>
                      </Link>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <NavLink
              to="/blog"
              className={({ isActive }) =>
                `hover:text-[#132235] transition-colors whitespace-nowrap shrink-0 ${
                  isActive ? 'text-[#1B6B99] font-semibold' : ''
                }`
              }
            >
              Journal
            </NavLink>

            <NavLink
              to="/track-order"
              className={({ isActive }) =>
                `hover:text-[#132235] transition-colors whitespace-nowrap shrink-0 ${
                  isActive ? 'text-[#1B6B99] font-semibold' : ''
                }`
              }
            >
              Track Order
            </NavLink>

            <NavLink
              to="/page/about-us"
              className={({ isActive }) =>
                `hover:text-[#132235] transition-colors whitespace-nowrap shrink-0 ${
                  isActive ? 'text-[#1B6B99] font-semibold' : ''
                }`
              }
            >
              About
            </NavLink>
          </nav>

          {/* Zone 3: Essential Commerce Affordances */}
          <div className="flex items-center gap-1 min-[375px]:gap-1.5 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search store"
              className="p-1.5 sm:p-2 text-[#132235]/80 hover:text-[#132235] rounded-lg hover:bg-[#D6E6F2]/60 transition-colors cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>

            <Link
              to="/wishlist"
              aria-label="Saved wishlist"
              className="hidden min-[360px]:inline-flex relative p-1.5 sm:p-2 text-[#132235]/80 hover:text-[#132235] rounded-lg hover:bg-[#D6E6F2]/60 transition-colors"
            >
              <Heart className="w-4 h-4" />
              {wishlistIds.length > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#C8ABE6] text-[#132235] text-[10px] font-mono font-bold flex items-center justify-center tabular-nums">
                  {wishlistIds.length}
                </span>
              )}
            </Link>

            {isStaff && (
              <Link
                to="/admin"
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#132235] bg-[#C8ABE6]/45 hover:bg-[#C8ABE6]/75 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <LayoutDashboard className="w-3.5 h-3.5" />
                Admin
              </Link>
            )}

            <Link
              to={user ? (isStaff ? '/admin' : '/account') : '/login'}
              aria-label={user ? 'Account' : 'Sign In'}
              className="inline-flex items-center gap-1.5 p-1.5 sm:px-3 sm:py-1.5 text-xs font-semibold text-[#132235] hover:bg-[#D6E6F2]/60 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <User className="w-4 h-4" />
              <span className="hidden sm:inline">
                {user ? user.fullName.split(' ')[0] || 'Account' : 'Sign In'}
              </span>
            </Link>

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              aria-label="Open shopping bag"
              className="inline-flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3.5 py-1.5 sm:py-2 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="font-mono tabular-nums">{cartCount}</span>
            </button>
          </div>
        </div>

        {/* Expandable Instant Search Bar */}
        <AnimatePresence>
          {searchOpen && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.15 }}
              className="border-t border-[#D6E6F2] bg-[#D6E6F2]/40 px-4 py-3"
            >
              <form onSubmit={handleSearchSubmit} className="max-w-3xl mx-auto flex items-center gap-1.5 sm:gap-2">
                <Search className="w-4 h-4 text-[#1B6B99] shrink-0 hidden min-[380px]:block" />
                <input
                  type="search"
                  autoFocus
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search AirPods, headphones, adapters, cables..."
                  className="flex-1 min-w-0 bg-[#FFFFFF] border border-[#6EB8E1]/50 rounded-lg px-3 py-2 text-sm text-[#132235] focus:outline-none focus:border-[#6EB8E1]"
                />
                <button
                  type="submit"
                  className="px-3 sm:px-4 py-2 text-xs font-bold bg-[#6EB8E1] text-[#132235] rounded-lg hover:bg-[#C8ABE6] transition-colors shrink-0 cursor-pointer"
                >
                  Search
                </button>
                <button
                  type="button"
                  onClick={() => setSearchOpen(false)}
                  aria-label="Close search"
                  className="p-1.5 sm:p-2 text-slate-600 hover:text-[#132235] shrink-0 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </form>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* Main Route Viewport */}
      <main className="flex-1">
        <Outlet />
      </main>

      {/* Multi-Column Flagship Footer */}
      <footer className="bg-[#D6E6F2]/75 text-[#132235] border-t border-[#6EB8E1]/40 mt-14 sm:mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 sm:gap-10">
          <div className="lg:col-span-2 space-y-4">
            <Link to="/" className="inline-block">
              <BrandLogo name={settings.storeName} logoUrl={settings.logoUrl} size="lg" />
            </Link>
            <p className="text-sm text-slate-600 max-w-sm leading-relaxed">{settings.tagline}</p>
            <div className="text-xs text-slate-600 space-y-1 pt-1">
              <p>{settings.storeAddress}</p>
              <p>
                {settings.businessEmail} · {settings.contactPhone}
              </p>
            </div>
            <form
              onSubmit={handleNewsletter}
              className="flex flex-col min-[380px]:flex-row items-stretch min-[380px]:items-center gap-2 max-w-sm pt-2"
            >
              <input
                type="email"
                required
                value={footerEmail}
                onChange={(e) => setFooterEmail(e.target.value)}
                placeholder="Enter email for private releases"
                className="flex-1 min-w-0 bg-[#FFFFFF] border border-[#6EB8E1]/50 rounded-lg px-3.5 py-2 text-xs text-[#132235] placeholder:text-slate-400 focus:outline-none focus:border-[#6EB8E1]"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Subscribe
              </button>
            </form>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#132235] mb-4">Departments</h4>
            <ul className="space-y-2.5 text-sm text-slate-700">
              <li>
                <Link to="/shop" className="hover:text-[#1B6B99] transition-colors">
                  All Flagship Products
                </Link>
              </li>
              {categories.map((cat) => (
                <li key={cat.id}>
                  <Link to={`/category/${cat.slug}`} className="hover:text-[#1B6B99] transition-colors">
                    {cat.name}
                  </Link>
                </li>
              ))}
              <li>
                <Link to="/blog" className="hover:text-[#1B6B99] transition-colors">
                  Editorial Journal
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#132235] mb-4">Customer Care</h4>
            <ul className="space-y-2.5 text-sm text-slate-700">
              <li>
                <Link to="/account" className="hover:text-[#1B6B99] transition-colors">
                  Customer Portal
                </Link>
              </li>
              <li>
                <Link to="/track-order" className="hover:text-[#1B6B99] transition-colors">
                  Live Order Tracking
                </Link>
              </li>
              {cmsPages.map((pg) => (
                <li key={pg.slug}>
                  <Link to={`/page/${pg.slug}`} className="hover:text-[#1B6B99] transition-colors">
                    {pg.title}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#132235] mb-4">Connect &amp; Portals</h4>
            <ul className="space-y-2.5 text-sm text-slate-700">
              {Object.entries(settings.socialLinks).map(([platform, url]) =>
                url ? (
                  <li key={platform}>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="capitalize hover:text-[#1B6B99] transition-colors"
                    >
                      {platform}
                    </a>
                  </li>
                ) : null
              )}
              <li>
                <a
                  href={floatingWhatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-emerald-700 font-semibold hover:text-emerald-800 transition-colors"
                >
                  WhatsApp Concierge
                </a>
              </li>
              <li>
                <Link to="/admin" className="text-[#1B6B99] font-semibold hover:underline transition-colors">
                  Staff Admin Console
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-[#6EB8E1]/30 py-5 pb-16 sm:pb-5 px-4 sm:px-6 lg:px-8 bg-[#FFFFFF]/55">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-slate-600">
            <p>© {new Date().getFullYear()} {settings.storeName} Inc. All rights reserved.</p>
          </div>
        </div>
      </footer>

      {/* Floating WhatsApp Concierge Button */}
      <a
        href={floatingWhatsAppUrl}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Chat on WhatsApp"
        className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-30 inline-flex items-center justify-center gap-2 w-11 h-11 sm:w-auto sm:h-auto sm:px-4 sm:py-3 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg shadow-emerald-950/20 transition-transform duration-150 hover:-translate-y-0.5 text-xs font-semibold"
      >
        <MessageCircle className="w-5 h-5 sm:w-4 sm:h-4 fill-current shrink-0" />
        <span className="hidden sm:inline">WhatsApp Concierge</span>
      </a>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
              className="fixed inset-0 bg-[#132235]/40"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.18 }}
              className="relative w-72 max-w-[85vw] bg-[#FFFFFF] border-r border-[#D6E6F2] h-full p-6 flex flex-col justify-between z-10 overflow-y-auto"
            >
              <div className="space-y-6">
                <div className="flex items-center justify-between">
                  <BrandLogo name={settings.storeName} logoUrl={settings.logoUrl} size="sm" />
                  <button
                    type="button"
                    onClick={() => setMobileMenuOpen(false)}
                    className="p-1.5 text-slate-500 hover:text-[#132235]"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <nav className="flex flex-col gap-3 text-sm font-medium text-[#132235]">
                  <Link to="/" onClick={() => setMobileMenuOpen(false)} className="py-1 hover:text-[#1B6B99]">
                    Home
                  </Link>
                  <Link to="/shop" onClick={() => setMobileMenuOpen(false)} className="py-1 hover:text-[#1B6B99]">
                    Shop All Products
                  </Link>
                  {categories.map((cat) => (
                    <Link
                      key={cat.id}
                      to={`/category/${cat.slug}`}
                      onClick={() => setMobileMenuOpen(false)}
                      className="py-1 pl-3 text-slate-600 hover:text-[#1B6B99]"
                    >
                      {cat.name}
                    </Link>
                  ))}
                  <Link to="/wishlist" onClick={() => setMobileMenuOpen(false)} className="py-1 hover:text-[#1B6B99]">
                    Saved Wishlist{wishlistIds.length > 0 ? ` (${wishlistIds.length})` : ''}
                  </Link>
                  <Link to="/blog" onClick={() => setMobileMenuOpen(false)} className="py-1 hover:text-[#1B6B99]">
                    Editorial Journal
                  </Link>
                  <Link to="/track-order" onClick={() => setMobileMenuOpen(false)} className="py-1 hover:text-[#1B6B99]">
                    Track Order
                  </Link>
                  <Link to="/account" onClick={() => setMobileMenuOpen(false)} className="py-1 hover:text-[#1B6B99]">
                    Customer Portal
                  </Link>
                  <Link to="/admin" onClick={() => setMobileMenuOpen(false)} className="py-1 text-[#1B6B99] font-semibold">
                    Admin Dashboard
                  </Link>
                </nav>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Slide-Over Shopping Cart Drawer */}
      <AnimatePresence>
        {isCartOpen && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCartOpen(false)}
              className="fixed inset-0 bg-[#132235]/40 backdrop-blur-xs"
            />
            <motion.aside
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.2 }}
              className="relative w-full max-w-md bg-[#FFFFFF] h-full shadow-2xl flex flex-col z-10 border-l border-[#D6E6F2]"
            >
              <div className="px-4 sm:px-6 py-4 border-b border-[#D6E6F2] flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-[#1B6B99]" />
                  <h2 className="font-display text-lg font-bold text-[#132235]">
                    Your Bag ({cartCount})
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setIsCartOpen(false)}
                  className="p-1.5 text-slate-500 hover:text-[#132235] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Free Shipping Progress Indicator */}
              <div className="px-4 sm:px-6 py-3 bg-[#D6E6F2]/55 border-b border-[#D6E6F2] text-xs">
                {remainingForFreeShip > 0 ? (
                  <p className="text-[#132235]">
                    Add{' '}
                    <span className="font-mono font-bold text-[#1B6B99] tabular-nums">
                      {formatMoney(remainingForFreeShip, settings.currencySymbol)}
                    </span>{' '}
                    more for complimentary insured shipping.
                  </p>
                ) : (
                  <p className="text-emerald-700 font-semibold">
                    You unlocked complimentary insured shipping!
                  </p>
                )}
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
                {cart.length === 0 ? (
                  <div className="text-center py-16 space-y-3">
                    <ShoppingBag className="w-10 h-10 text-[#6EB8E1] mx-auto" />
                    <p className="text-sm font-medium text-[#132235]">Your shopping bag is empty</p>
                    <p className="text-xs text-slate-500">
                      Explore original AirPods, Bluetooth headphones, speakers, power banks, adapters, and fast cables.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setIsCartOpen(false);
                        navigate('/shop');
                      }}
                      className="mt-2 px-4 py-2 text-xs font-bold bg-[#6EB8E1] text-[#132235] rounded-lg hover:bg-[#C8ABE6] cursor-pointer"
                    >
                      Explore Catalog
                    </button>
                  </div>
                ) : (
                  cart.map((item) => (
                    <div
                      key={item.key}
                      className="flex gap-3 sm:gap-3.5 pb-4 border-b border-[#D6E6F2]/70 last:border-none"
                    >
                      <Link
                        to={`/product/${item.slug}`}
                        onClick={() => setIsCartOpen(false)}
                        className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl overflow-hidden bg-[#D6E6F2]/40 shrink-0"
                      >
                        <SmartImage src={item.imageUrl} alt={item.title} className="w-full h-full object-cover" />
                      </Link>
                      <div className="flex-1 min-w-0">
                        <Link
                          to={`/product/${item.slug}`}
                          onClick={() => setIsCartOpen(false)}
                          className="text-sm font-semibold text-[#132235] hover:text-[#1B6B99] line-clamp-1"
                        >
                          {item.title}
                        </Link>
                        {item.variationLabel && (
                          <p className="text-xs text-slate-500 mt-0.5">{item.variationLabel}</p>
                        )}
                        <p className="text-xs font-mono text-slate-400 mt-0.5">{item.sku}</p>

                        <div className="flex flex-wrap items-center justify-between gap-2 mt-3">
                          <div className="inline-flex items-center border border-[#D6E6F2] rounded-lg bg-[#FFFFFF]">
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(item.key, item.quantity - 1)}
                              className="p-1.5 text-slate-600 hover:text-[#132235] cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="px-2.5 text-xs font-mono font-semibold tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateCartQuantity(item.key, item.quantity + 1)}
                              className="p-1.5 text-slate-600 hover:text-[#132235] cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>

                          <div className="flex items-center gap-3">
                            <span className="text-sm font-mono font-semibold text-[#132235] tabular-nums">
                              {formatMoney(item.unitPrice * item.quantity, settings.currencySymbol)}
                            </span>
                            <button
                              type="button"
                              onClick={() => removeFromCart(item.key)}
                              aria-label="Remove item"
                              className="text-slate-400 hover:text-rose-600 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {cart.length > 0 && (
                <div className="p-4 sm:p-6 border-t border-[#D6E6F2] bg-[#D6E6F2]/35 space-y-3">
                  <div className="flex items-center justify-between text-sm">
                    <span className="text-slate-600">Subtotal</span>
                    <span className="font-mono text-base font-bold text-[#132235] tabular-nums">
                      {formatMoney(cartSubtotal, settings.currencySymbol)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    Coupons, shipping method, and applicable taxes calculated at checkout.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCartOpen(false);
                      navigate('/checkout');
                    }}
                    className="w-full py-3 px-4 text-sm font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-xl transition-colors cursor-pointer"
                  >
                    Proceed to Secure Checkout
                  </button>
                  <a
                    href={cartWhatsAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 px-4 text-xs font-semibold border border-emerald-600 text-emerald-700 bg-[#FFFFFF] hover:bg-emerald-50 rounded-xl flex items-center justify-center gap-2 transition-colors text-center"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" />
                    Inquire or Order Bag via WhatsApp
                  </a>
                </div>
              )}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Global Non-Blocking Toast Stack */}
      <ToastViewport />
    </div>
  );
}

export function ToastViewport() {
  const { toasts, dismissToast } = useStore();
  return (
    <div className="fixed top-16 inset-x-3 sm:inset-x-auto sm:right-4 z-50 flex flex-col gap-2 sm:max-w-sm sm:w-full pointer-events-none">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: 0.16 }}
            className="pointer-events-auto bg-[#FFFFFF] border border-[#6EB8E1]/60 rounded-xl shadow-lg p-3.5 flex items-start gap-3"
          >
            {t.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />}
            {t.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />}
            {t.type === 'info' && <Info className="w-4 h-4 text-[#1B6B99] shrink-0 mt-0.5" />}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-[#132235]">{t.title}</p>
              {t.description && <p className="text-xs text-slate-500 mt-0.5">{t.description}</p>}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="text-slate-400 hover:text-[#132235] cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
