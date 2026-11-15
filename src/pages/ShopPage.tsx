import React, { useEffect, useState } from 'react';
import { Link, useLocation, useParams, useSearchParams } from 'react-router-dom';
import { ChevronDown, Filter, RotateCcw, Search, Star } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiFetch } from '../lib/api';
import { Product } from '../types';
import { ProductCard, SEOHead } from '../components/SEOHead';

export function ShopPage() {
  const { slug: categoryParam } = useParams<{ slug?: string }>();
  const location = useLocation();
  const isWishlistPage = location.pathname === '/wishlist';
  const [searchParams, setSearchParams] = useSearchParams();
  const { settings, categories, wishlistIds } = useStore();

  const [products, setProducts] = useState<Product[]>([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const search = searchParams.get('search') || '';
  const collection = searchParams.get('collection') || '';
  const sort = searchParams.get('sort') || 'popular';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const inStock = searchParams.get('inStock') === 'true';
  const minRating = searchParams.get('minRating') || '';
  const page = Math.max(1, Number(searchParams.get('page') || 1));

  const activeCategory = categories.find((c) => c.slug === categoryParam);

  useEffect(() => {
    let active = true;
    setLoading(true);

    const qs = new URLSearchParams();
    if (categoryParam) qs.set('category', categoryParam);
    if (search) qs.set('search', search);
    if (collection) qs.set('collection', collection);
    if (sort) qs.set('sort', sort);
    if (minPrice) qs.set('minPrice', minPrice);
    if (maxPrice) qs.set('maxPrice', maxPrice);
    if (inStock) qs.set('inStock', 'true');
    if (minRating) qs.set('minRating', minRating);
    qs.set('page', String(page));
    qs.set('limit', isWishlistPage ? '48' : '9');

    apiFetch(`/api/store/products?${qs.toString()}`)
      .then((res) => {
        if (!active) return;
        let list: Product[] = res.products || [];
        if (isWishlistPage) {
          list = list.filter((p) => wishlistIds.includes(p.id));
        }
        setProducts(list);
        setTotal(isWishlistPage ? list.length : res.pagination?.total || list.length);
        setTotalPages(isWishlistPage ? 1 : res.pagination?.totalPages || 1);
      })
      .catch((err) => console.error('Shop fetch error:', err))
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [categoryParam, search, collection, sort, minPrice, maxPrice, inStock, minRating, page, isWishlistPage, wishlistIds]);

  const updateParam = (key: string, val: string) => {
    const next = new URLSearchParams(searchParams);
    if (val) next.set(key, val);
    else next.delete(key);
    if (key !== 'page') next.set('page', '1');
    setSearchParams(next);
  };

  const resetFilters = () => {
    setSearchParams({});
  };

  const pageTitle = isWishlistPage
    ? `Saved Wishlist — ${settings.storeName}`
    : activeCategory
    ? `${activeCategory.name} — ${settings.storeName}`
    : `Shop All Flagship Goods — ${settings.storeName}`;

  const activeFilterCount =
    (categoryParam ? 1 : 0) +
    (search ? 1 : 0) +
    (collection ? 1 : 0) +
    (minPrice ? 1 : 0) +
    (maxPrice ? 1 : 0) +
    (inStock ? 1 : 0) +
    (minRating ? 1 : 0);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-7 sm:py-10">
      <SEOHead
        title={pageTitle}
        description={activeCategory?.description || settings.tagline}
      />

      {/* Breadcrumbs & Header */}
      <div className="mb-6 sm:mb-8 pb-5 sm:pb-6 border-b border-[#D6E6F2] flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <nav className="text-xs text-slate-500 mb-2 flex flex-wrap items-center gap-1.5">
            <Link to="/" className="hover:text-[#132235]">
              Home
            </Link>
            <span>/</span>
            <Link to="/shop" className="hover:text-[#132235]">
              Shop
            </Link>
            {activeCategory && (
              <>
                <span>/</span>
                <span className="text-[#132235] font-medium">{activeCategory.name}</span>
              </>
            )}
            {isWishlistPage && (
              <>
                <span>/</span>
                <span className="text-[#132235] font-medium">Wishlist</span>
              </>
            )}
          </nav>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#132235]">
            {isWishlistPage
              ? 'Your Saved Wishlist'
              : activeCategory
              ? activeCategory.name
              : 'All Original Products'}
          </h1>
          {activeCategory?.description && (
            <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">{activeCategory.description}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between sm:justify-start gap-2.5 sm:gap-3">
          <span className="text-xs font-mono text-slate-500 tabular-nums shrink-0">
            {total} {total === 1 ? 'Product' : 'Products'}
          </span>
          <select
            value={sort}
            onChange={(e) => updateParam('sort', e.target.value)}
            aria-label="Sort products"
            className="w-full min-[380px]:w-auto px-3.5 py-2 text-xs font-medium bg-[#FFFFFF] border border-[#6EB8E1]/50 rounded-xl text-[#132235] focus:outline-none focus:border-[#6EB8E1]"
          >
            <option value="popular">Sort: Most Popular</option>
            <option value="newest">Sort: Newest Arrivals</option>
            <option value="price_asc">Sort: Price Low to High</option>
            <option value="price_desc">Sort: Price High to Low</option>
            <option value="rating">Sort: Highest Rated</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8">
        {/* Faceted Filter Sidebar (Collapsible on Mobile, Always Open on Desktop) */}
        {!isWishlistPage && (
          <aside className="lg:col-span-3 space-y-4 lg:space-y-6">
            <button
              type="button"
              onClick={() => setMobileFiltersOpen((v) => !v)}
              className="lg:hidden w-full flex items-center justify-between px-4 py-3 bg-[#D6E6F2]/55 border border-[#6EB8E1]/35 rounded-xl text-xs font-bold text-[#132235] cursor-pointer"
            >
              <span className="inline-flex items-center gap-2">
                <Filter className="w-4 h-4 text-[#1B6B99]" />
                Filters &amp; Departments
                {activeFilterCount > 0 && (
                  <span className="font-mono text-[#1B6B99]">({activeFilterCount})</span>
                )}
              </span>
              <ChevronDown
                className={`w-4 h-4 transition-transform ${mobileFiltersOpen ? 'rotate-180' : ''}`}
              />
            </button>

            <div
              className={`${
                mobileFiltersOpen ? 'block' : 'hidden'
              } lg:block bg-[#D6E6F2]/45 border border-[#D6E6F2] rounded-2xl p-4 sm:p-5 space-y-5 sm:space-y-6`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#132235]">
                  <Filter className="w-4 h-4 text-[#1B6B99]" />
                  <span>Filter Catalog</span>
                </div>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-[#1B6B99] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset
                </button>
              </div>

              {/* Keyword Search */}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#132235]">Keyword or SKU</label>
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => updateParam('search', e.target.value)}
                    placeholder="Filter products..."
                    className="w-full pl-8 pr-3 py-2 text-xs bg-[#FFFFFF] border border-[#6EB8E1]/40 rounded-lg focus:outline-none focus:border-[#6EB8E1]"
                  />
                </div>
              </div>

              {/* Categories */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#132235]">Department</p>
                <div className="flex flex-col gap-1.5 text-xs">
                  <Link
                    to="/shop"
                    className={`px-2.5 py-1.5 rounded-lg transition-colors ${
                      !categoryParam ? 'bg-[#6EB8E1] text-[#132235] font-bold' : 'text-slate-700 hover:bg-[#FFFFFF]'
                    }`}
                  >
                    All Departments
                  </Link>
                  {categories.map((cat) => (
                    <Link
                      key={cat.id}
                      to={`/category/${cat.slug}`}
                      className={`px-2.5 py-1.5 rounded-lg flex items-center justify-between transition-colors ${
                        categoryParam === cat.slug
                          ? 'bg-[#6EB8E1] text-[#132235] font-bold'
                          : 'text-slate-700 hover:bg-[#FFFFFF]'
                      }`}
                    >
                      <span>{cat.name}</span>
                      <span className="font-mono tabular-nums opacity-75">{cat.product_count ?? 0}</span>
                    </Link>
                  ))}
                </div>
              </div>

              {/* Price Range */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#132235]">Price Range ({settings.currencySymbol})</p>
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={0}
                    value={minPrice}
                    onChange={(e) => updateParam('minPrice', e.target.value)}
                    placeholder="Min"
                    className="w-full px-3 py-2 text-xs font-mono bg-[#FFFFFF] border border-[#6EB8E1]/40 rounded-lg"
                  />
                  <input
                    type="number"
                    min={0}
                    value={maxPrice}
                    onChange={(e) => updateParam('maxPrice', e.target.value)}
                    placeholder="Max"
                    className="w-full px-3 py-2 text-xs font-mono bg-[#FFFFFF] border border-[#6EB8E1]/40 rounded-lg"
                  />
                </div>
              </div>

              {/* Availability */}
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-xs font-medium text-[#132235] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={inStock}
                    onChange={(e) => updateParam('inStock', e.target.checked ? 'true' : '')}
                    className="rounded border-[#6EB8E1]"
                  />
                  In-Stock Ready to Ship Only
                </label>
                <label className="flex items-center gap-2 text-xs font-medium text-[#132235] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={collection === 'special_offers'}
                    onChange={(e) => updateParam('collection', e.target.checked ? 'special_offers' : '')}
                    className="rounded border-[#6EB8E1]"
                  />
                  On Promotional Sale
                </label>
              </div>

              {/* Customer Rating */}
              <div className="space-y-2">
                <p className="text-xs font-semibold text-[#132235]">Minimum Rating</p>
                <div className="flex items-center gap-1.5">
                  {[4, 4.5].map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => updateParam('minRating', minRating === String(r) ? '' : String(r))}
                      className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-mono border cursor-pointer ${
                        minRating === String(r)
                          ? 'bg-[#C8ABE6] text-[#132235] border-[#C8ABE6] font-bold'
                          : 'bg-[#FFFFFF] text-[#132235] border-[#6EB8E1]/40 hover:bg-[#D6E6F2]/50'
                      }`}
                    >
                      <Star className="w-3 h-3 fill-amber-400 text-amber-400" />
                      {r}+
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </aside>
        )}

        {/* Product Grid */}
        <div className={isWishlistPage ? 'lg:col-span-12' : 'lg:col-span-9'}>
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div key={i} className="border border-[#D6E6F2] rounded-2xl overflow-hidden animate-pulse">
                  <div className="aspect-[4/3] bg-[#D6E6F2]/55" />
                  <div className="p-5 space-y-3">
                    <div className="h-3 bg-[#D6E6F2] rounded w-1/3" />
                    <div className="h-5 bg-[#D6E6F2] rounded w-3/4" />
                    <div className="h-8 bg-[#D6E6F2] rounded w-1/2 mt-4" />
                  </div>
                </div>
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="border border-[#D6E6F2] rounded-2xl p-12 text-center space-y-3 bg-[#D6E6F2]/35">
              <p className="font-display text-lg font-bold text-[#132235]">
                {isWishlistPage ? 'Your wishlist has no saved items yet' : 'No matching products found'}
              </p>
              <p className="text-xs text-slate-600 max-w-md mx-auto">
                {isWishlistPage
                  ? 'Tap the heart icon on any flagship product card to save items for quick comparison.'
                  : 'Try broadening your price filter, clearing search terms, or exploring all departments.'}
              </p>
              <Link
                to="/shop"
                onClick={resetFilters}
                className="inline-block mt-2 px-5 py-2.5 text-xs font-bold bg-[#6EB8E1] text-[#132235] rounded-xl hover:bg-[#C8ABE6]"
              >
                Explore All Products
              </Link>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                {products.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>

              {totalPages > 1 && (
                <div className="flex flex-wrap items-center justify-center gap-2 mt-8 sm:mt-10">
                  {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pNum) => (
                    <button
                      key={pNum}
                      type="button"
                      onClick={() => updateParam('page', String(pNum))}
                      className={`w-9 h-9 rounded-lg text-xs font-mono font-bold cursor-pointer ${
                        pNum === page
                          ? 'bg-[#6EB8E1] text-[#132235]'
                          : 'bg-[#FFFFFF] border border-[#D6E6F2] text-[#132235] hover:bg-[#D6E6F2]/60'
                      }`}
                    >
                      {pNum}
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
