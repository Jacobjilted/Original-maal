import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  Copy,
  Download,
  Edit3,
  FolderPlus,
  Layers,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { apiFetch, downloadAuthenticatedCsv, formatMoney, ORDER_STATUS_LABELS } from '../../lib/api';
import { Product } from '../../types';
import { SmartImage } from '../../components/SEOHead';

// ============================================================================
// 1. ADMIN DASHBOARD OVERVIEW (KPIs, Date Filters, SVG Revenue Chart, Alerts)
// ============================================================================
export function AdminOverviewPage() {
  const { settings, notify } = useStore();
  const [range, setRange] = useState('30d');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ range });
      if (range === 'custom' && fromDate) qs.set('from', fromDate);
      if (range === 'custom' && toDate) qs.set('to', toDate);
      const res = await apiFetch(`/api/admin/dashboard?${qs.toString()}`);
      setData(res);
    } catch (err: any) {
      notify(err.message || 'Unable to load dashboard metrics', 'error');
    } finally {
      setLoading(false);
    }
  }, [range, fromDate, toDate, notify]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const metrics = data?.metrics || {};
  const chartSeries: Array<{ date: string; revenue: number; orders: number }> = data?.chartSeries || [];
  const maxRevenue = Math.max(100, ...chartSeries.map((c) => c.revenue));

  return (
    <div className="space-y-8">
      {/* Header + Date Filter Controls */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#132235]">Executive Store Overview</h1>
          <p className="text-xs text-[#132235]/65 mt-1">
            Real-time revenue, order lifecycle throughput, low-stock alerts, and payment activity.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'today', label: 'Today' },
            { id: '7d', label: 'Last 7 Days' },
            { id: '30d', label: 'Last 30 Days' },
            { id: 'this_month', label: 'This Month' },
            { id: 'year', label: 'This Year' },
            { id: 'all', label: 'All Time' },
            { id: 'custom', label: 'Custom' },
          ].map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setRange(opt.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                range === opt.id
                  ? 'bg-[#6EB8E1] text-[#132235] font-bold'
                  : 'bg-[#FFFFFF] border border-[#D6E6F2] text-[#132235]/80 hover:bg-[#D6E6F2]/50'
              }`}
            >
              {opt.label}
            </button>
          ))}
          {range === 'custom' && (
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="px-2.5 py-1 text-xs bg-[#FFFFFF] border border-[#D6E6F2] rounded-lg font-mono focus:outline-none focus:border-[#6EB8E1]"
              />
              <span className="text-xs text-[#132235]/60">to</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="px-2.5 py-1 text-xs bg-[#FFFFFF] border border-[#D6E6F2] rounded-lg font-mono focus:outline-none focus:border-[#6EB8E1]"
              />
            </div>
          )}
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4">
        <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-3.5 sm:p-5 shadow-xs min-w-0">
          <p className="text-xs font-medium text-[#132235]/65">Net Sales Revenue</p>
          <p className="font-mono text-lg sm:text-2xl xl:text-3xl font-bold text-[#132235] mt-1.5 tabular-nums truncate">
            {formatMoney(metrics.totalSales || 0, settings.currencySymbol)}
          </p>
          <p className="text-[11px] text-[#132235]/60 mt-1 font-mono tabular-nums">
            {metrics.completedOrders ?? 0} delivered · {metrics.processingOrders ?? 0} active
          </p>
        </div>

        <div className="bg-[#D6E6F2]/40 border border-[#6EB8E1]/35 rounded-2xl p-3.5 sm:p-5 min-w-0">
          <p className="text-xs font-medium text-[#132235]/70">Total Orders</p>
          <p className="font-mono text-lg sm:text-2xl xl:text-3xl font-bold text-[#132235] mt-1.5 tabular-nums truncate">
            {metrics.totalOrders ?? 0}
          </p>
          <p className="text-[11px] text-[#132235]/65 mt-1 font-mono tabular-nums">
            Pending: {metrics.pendingOrders ?? 0} · Cancelled/Refunded: {metrics.cancelledOrders ?? 0}
          </p>
        </div>

        <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-3.5 sm:p-5 shadow-xs min-w-0">
          <p className="text-xs font-medium text-[#132235]/65">Catalog Products</p>
          <p className="font-mono text-lg sm:text-2xl xl:text-3xl font-bold text-[#132235] mt-1.5 tabular-nums truncate">
            {metrics.totalProducts ?? 0}
          </p>
          <p className="text-[11px] text-[#1B6B99] font-semibold mt-1 font-mono tabular-nums">
            {metrics.lowStockCount ?? 0} SKU(s) at or below low-stock threshold
          </p>
        </div>

        <div className="bg-[#C8ABE6]/25 border border-[#C8ABE6]/50 rounded-2xl p-3.5 sm:p-5 min-w-0">
          <p className="text-xs font-medium text-[#132235]/70">Registered Customers</p>
          <p className="font-mono text-lg sm:text-2xl xl:text-3xl font-bold text-[#132235] mt-1.5 tabular-nums truncate">
            {metrics.totalCustomers ?? 0}
          </p>
          <p className="text-[11px] text-[#132235]/65 mt-1">
            Includes post-checkout linked accounts
          </p>
        </div>
      </div>

      {/* Revenue & Orders Interactive Bar Chart + Low Stock Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 sm:p-6 space-y-5 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-[#132235]">Daily Revenue &amp; Order Velocity</h2>
              <p className="text-xs text-[#132235]/65">14-day rolling ledger across non-cancelled orders</p>
            </div>
            <Link to="/admin/analytics" className="text-xs font-semibold text-[#1B6B99] hover:underline shrink-0">
              Full Analytics &amp; Reports →
            </Link>
          </div>

          {loading ? (
            <div className="h-52 bg-[#D6E6F2]/35 rounded-xl animate-pulse" />
          ) : (
            <div className="overflow-x-auto">
              <div className="h-56 min-w-[420px] sm:min-w-0 flex items-end gap-2 pt-6 pb-2 border-b border-[#D6E6F2]">
                {chartSeries.map((pt) => {
                const heightPct = Math.max(4, Math.round((pt.revenue / maxRevenue) * 100));
                return (
                  <div key={pt.date} className="flex-1 flex flex-col items-center gap-2 group relative">
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity absolute -top-9 bg-[#132235] text-[#FFFFFF] text-[10px] font-mono px-2 py-1 rounded whitespace-nowrap pointer-events-none z-10">
                      {pt.date}: {formatMoney(pt.revenue, settings.currencySymbol)} ({pt.orders} ord)
                    </div>
                    <div className="w-full h-40 flex items-end justify-center">
                      <div
                        className={`w-full max-w-[28px] rounded-t-md transition-all ${
                          pt.revenue > 0 ? 'bg-[#6EB8E1] group-hover:bg-[#C8ABE6]' : 'bg-[#D6E6F2]'
                        }`}
                        style={{ height: `${heightPct}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-mono text-[#132235]/55 tabular-nums">
                      {pt.date.slice(5)}
                    </span>
                  </div>
                );
              })}
              </div>
            </div>
          )}
        </div>

        {/* Low Stock Alert Panel */}
        <div className="lg:col-span-4 bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#132235]">Low-Stock Watchlist</h2>
            <Link to="/admin/inventory" className="text-xs font-semibold text-[#1B6B99] hover:underline">
              Adjust Stock
            </Link>
          </div>

          {!data?.lowStockItems?.length ? (
            <p className="text-xs text-[#132235]/65 py-8 text-center">
              All SKUs are healthy above their reorder threshold.
            </p>
          ) : (
            <div className="divide-y divide-[#D6E6F2]">
              {data.lowStockItems.map((item: any) => (
                <div key={item.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#132235] truncate">{item.product_title}</p>
                    <p className="text-[11px] font-mono text-[#132235]/60">{item.sku}</p>
                  </div>
                  <span
                    className={`font-mono text-xs font-bold tabular-nums shrink-0 ${
                      item.stock_quantity === 0 ? 'text-rose-700' : 'text-[#1B6B99]'
                    }`}
                  >
                    {item.stock_quantity} left
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recent Orders & Best Selling Products */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#132235]">Recent Orders</h2>
            <Link to="/admin/orders" className="text-xs font-semibold text-[#1B6B99] hover:underline">
              Manage Orders
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[460px] text-xs">
              <thead>
                <tr className="border-b border-[#D6E6F2] text-[#132235]/65 text-left">
                  <th className="pb-2.5">Order</th>
                  <th className="pb-2.5">Customer</th>
                  <th className="pb-2.5">Status</th>
                  <th className="pb-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6E6F2]">
                {(data?.recentOrders || []).map((o: any) => (
                  <tr key={o.id}>
                    <td className="py-2.5 font-mono font-semibold text-[#132235]">{o.order_number}</td>
                    <td className="py-2.5 text-[#132235]/75">{o.customer_name}</td>
                    <td className="py-2.5 font-semibold text-[#1B6B99]">
                      {ORDER_STATUS_LABELS[o.status] || o.status}
                    </td>
                    <td className="py-2.5 text-right font-mono font-semibold tabular-nums">
                      {formatMoney(Number(o.grand_total), settings.currencySymbol)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#132235]">Best-Selling Products</h2>
            <Link to="/admin/products" className="text-xs font-semibold text-[#1B6B99] hover:underline">
              Catalog
            </Link>
          </div>
          <div className="divide-y divide-[#D6E6F2]">
            {(data?.bestSelling || []).map((p: any) => (
              <div key={p.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-[#132235] truncate">{p.title}</p>
                  <p className="font-mono text-[11px] text-[#132235]/60">{p.sku}</p>
                </div>
                <span className="font-mono font-semibold text-[#132235] tabular-nums shrink-0">
                  {p.sold_count} sold
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 2. PRODUCT MANAGEMENT (CRUD, Variations, Gallery Upload, Bulk Ops, CSV, Taxonomies)
// ============================================================================
export function AdminProductsPage() {
  const { settings, notify, refreshBootstrap } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<any[]>([]);
  const [tags, setTags] = useState<any[]>([]);
  const [attributes, setAttributes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Taxonomy modal
  const [showTaxonomyPanel, setShowTaxonomyPanel] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newTagName, setNewTagName] = useState('');
  const [newAttrName, setNewAttrName] = useState('');
  const [newAttrValues, setNewAttrValues] = useState('');

  // CSV Import Modal
  const [showCsvModal, setShowCsvModal] = useState(false);
  const [csvText, setCsvText] = useState(
    'Title,SKU,RegularPrice,SalePrice,StockQuantity,Visibility\nStudio Desk Pad,OM-PAD-01,68,54,40,published'
  );

  // Add/Edit Product Drawer
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [slug, setSlug] = useState('');
  const [sku, setSku] = useState('');
  const [productType, setProductType] = useState<'simple' | 'variable'>('simple');
  const [regularPrice, setRegularPrice] = useState('149');
  const [salePrice, setSalePrice] = useState('');
  const [stockQuantity, setStockQuantity] = useState('25');
  const [lowStockThreshold, setLowStockThreshold] = useState('5');
  const [categoryId, setCategoryId] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [shippingInfo, setShippingInfo] = useState('Ships within 24 hours with insured courier tracking.');
  const [visibility, setVisibility] = useState<'published' | 'draft' | 'scheduled'>('published');
  const [publishAt, setPublishAt] = useState('');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isBestSeller, setIsBestSeller] = useState(false);
  const [isNewArrival, setIsNewArrival] = useState(true);
  const [isTrending, setIsTrending] = useState(false);
  const [images, setImages] = useState<Array<{ url: string; altText: string; isFeatured: boolean }>>([]);
  const [specs, setSpecs] = useState<Array<{ label: string; value: string }>>([]);
  const [variations, setVariations] = useState<
    Array<{ sku: string; attrKey: string; attrVal: string; regularPrice: string; salePrice: string; stockQuantity: string; imageUrl?: string }>
  >([]);
  const [seoTitle, setSeoTitle] = useState('');
  const [metaDescription, setMetaDescription] = useState('');
  const [uploadingImg, setUploadingImg] = useState(false);
  const [showMediaPicker, setShowMediaPicker] = useState(false);
  const [mediaLibraryItems, setMediaLibraryItems] = useState<Array<{ id: string; file_url: string; alt_text: string; file_name: string }>>([]);
  const [loadingMediaPicker, setLoadingMediaPicker] = useState(false);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    try {
      const [prodRes, taxRes] = await Promise.all([
        apiFetch('/api/admin/products'),
        apiFetch('/api/admin/categories'),
      ]);
      setProducts(prodRes.products || []);
      setCategories(taxRes.categories || []);
      setTags(taxRes.tags || []);
      setAttributes(taxRes.attributes || []);
    } catch (err: any) {
      notify(err.message || 'Failed to load catalog', 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    loadCatalog();
  }, [loadCatalog]);

  const openCreateModal = () => {
    setEditingId(null);
    setTitle('');
    setSlug('');
    setSku(`OM-${Math.floor(1000 + Math.random() * 9000)}`);
    setProductType('simple');
    setRegularPrice('129');
    setSalePrice('');
    setStockQuantity('25');
    setLowStockThreshold('5');
    setCategoryId(categories[0]?.id || '');
    setTagsInput('Design, Flagship');
    setShortDescription('');
    setDescription('');
    setShippingInfo('Ships within 24 hours. Insured tracked delivery.');
    setVisibility('published');
    setPublishAt('');
    setIsFeatured(true);
    setIsBestSeller(false);
    setIsNewArrival(true);
    setIsTrending(false);
    setImages([]);
    setSpecs([{ label: 'Material', value: 'Anodized Aluminum' }]);
    setVariations([]);
    setSeoTitle('');
    setMetaDescription('');
    setShowMediaPicker(false);
    setEditorOpen(true);
  };

  const openEditModal = (p: Product) => {
    setEditingId(p.id);
    setTitle(p.title);
    setSlug(p.slug);
    setSku(p.sku);
    setProductType(p.productType);
    setRegularPrice(String(p.regularPrice));
    setSalePrice(p.salePrice !== null ? String(p.salePrice) : '');
    setStockQuantity(String(p.stockQuantity));
    setLowStockThreshold('5');
    setCategoryId(p.categoryId || '');
    setTagsInput(p.tags.join(', '));
    setShortDescription(p.shortDescription);
    setDescription(p.description);
    setShippingInfo(p.shippingInfo);
    setVisibility(p.visibility);
    setPublishAt('');
    setIsFeatured(p.isFeatured);
    setIsBestSeller(p.isBestSeller);
    setIsNewArrival(p.isNewArrival);
    setIsTrending(p.isTrending);
    const hasExplicitFeatured = p.images.some((im) => im.isFeatured);
    setImages(
      p.images.map((im, idx) => ({
        url: im.url,
        altText: im.altText || p.title,
        isFeatured: hasExplicitFeatured ? im.isFeatured : idx === 0,
      }))
    );
    setSpecs(p.specifications.length ? p.specifications : []);
    setVariations(
      p.variations.map((v) => {
        const entries = Object.entries(v.attributes);
        return {
          sku: v.sku,
          attrKey: entries[0]?.[0] || 'Option',
          attrVal: entries[0]?.[1] || 'Standard',
          regularPrice: String(v.regularPrice),
          salePrice: v.salePrice !== null ? String(v.salePrice) : '',
          stockQuantity: String(v.stockQuantity),
          imageUrl: v.imageUrl || '',
        };
      })
    );
    setSeoTitle(p.seoTitle || p.title);
    setMetaDescription(p.metaDescription || p.shortDescription);
    setShowMediaPicker(false);
    setEditorOpen(true);
  };

  const toggleMediaPicker = async () => {
    const next = !showMediaPicker;
    setShowMediaPicker(next);
    if (next) {
      setLoadingMediaPicker(true);
      try {
        const res = await apiFetch('/api/admin/media');
        setMediaLibraryItems(res.media || []);
      } catch (err: any) {
        notify(err.message || 'Unable to load media library', 'error');
      } finally {
        setLoadingMediaPicker(false);
      }
    }
  };

  const handleUploadProductFiles = async (fileList: FileList) => {
    const files = Array.from(fileList);
    if (!files.length) return;
    setUploadingImg(true);
    try {
      const uploaded: Array<{ url: string; altText: string }> = [];
      for (const file of files) {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('altText', title || file.name);
        const res = await apiFetch('/api/admin/media/upload', { method: 'POST', body: fd });
        uploaded.push({ url: res.media.file_url, altText: res.media.alt_text });
      }
      setImages((prev) => {
        const hasFeatured = prev.some((im) => im.isFeatured);
        return [
          ...prev,
          ...uploaded.map((u, idx) => ({
            url: u.url,
            altText: u.altText,
            isFeatured: !hasFeatured && idx === 0,
          })),
        ];
      });
      notify(
        uploaded.length > 1 ? `${uploaded.length} product images uploaded` : 'Product image uploaded',
        'success',
        'Click Save Product Changes to publish'
      );
    } catch (err: any) {
      notify(err.message || 'Upload failed', 'error');
    } finally {
      setUploadingImg(false);
    }
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (uploadingImg) {
      notify('Please wait for image uploads to finish', 'info');
      return;
    }
    try {
      const formattedVars = variations.map((v) => ({
        sku: v.sku,
        attributes: { [v.attrKey || 'Option']: v.attrVal || 'Default' },
        regularPrice: Number(v.regularPrice || regularPrice),
        salePrice: v.salePrice ? Number(v.salePrice) : null,
        stockQuantity: Number(v.stockQuantity || 5),
        imageUrl: v.imageUrl || '',
      }));

      const attrSummary =
        productType === 'variable' && variations.length > 0
          ? [
              {
                name: variations[0].attrKey || 'Option',
                values: Array.from(new Set(variations.map((v) => v.attrVal).filter(Boolean))),
              },
            ]
          : [];

      const featuredUrl = images.find((im) => im.isFeatured)?.url || images[0]?.url || '';

      const payload = {
        title,
        slug: slug || undefined,
        sku,
        productType,
        regularPrice: Number(regularPrice),
        salePrice: salePrice !== '' ? Number(salePrice) : null,
        stockQuantity: Number(stockQuantity),
        lowStockThreshold: Number(lowStockThreshold),
        categoryId: categoryId || null,
        tags: tagsInput
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        attributes: attrSummary,
        specifications: specs.filter((s) => s.label.trim()),
        shortDescription,
        description,
        shippingInfo,
        visibility,
        publishAt: publishAt || null,
        isFeatured,
        isBestSeller,
        isNewArrival,
        isTrending,
        images,
        variations: formattedVars,
        seoTitle: seoTitle || title,
        metaDescription: metaDescription || shortDescription,
        ogImageUrl: featuredUrl,
      };

      if (editingId) {
        await apiFetch(`/api/admin/products/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        notify('Product updated & live on storefront', 'success');
      } else {
        await apiFetch('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notify('New product created & published to catalog', 'success');
      }

      setEditorOpen(false);
      await loadCatalog();
      await refreshBootstrap();
    } catch (err: any) {
      notify(err.message || 'Unable to save product', 'error');
    }
  };

  const handleDuplicate = async (id: string) => {
    try {
      await apiFetch(`/api/admin/products/${id}/duplicate`, { method: 'POST' });
      notify('Product duplicated as draft', 'success');
      await loadCatalog();
    } catch (err: any) {
      notify(err.message || 'Duplicate failed', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiFetch(`/api/admin/products/${id}`, { method: 'DELETE' });
      setConfirmDeleteId(null);
      notify('Product deleted', 'info');
      await loadCatalog();
      await refreshBootstrap();
    } catch (err: any) {
      notify(err.message || 'Delete failed', 'error');
    }
  };

  const handleBulkAction = async (action: 'publish' | 'draft' | 'delete') => {
    if (!selectedIds.length) return;
    try {
      await apiFetch('/api/admin/products/bulk', {
        method: 'POST',
        body: JSON.stringify({ ids: selectedIds, action }),
      });
      setSelectedIds([]);
      notify(`Bulk action "${action}" applied`, 'success');
      await loadCatalog();
      await refreshBootstrap();
    } catch (err: any) {
      notify(err.message || 'Bulk operation failed', 'error');
    }
  };

  const handleImportCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch('/api/admin/products/import-csv', {
        method: 'POST',
        body: JSON.stringify({ csvText }),
      });
      notify(`Imported ${res.imported} product(s) from CSV`, 'success');
      setShowCsvModal(false);
      await loadCatalog();
    } catch (err: any) {
      notify(err.message || 'CSV import failed', 'error');
    }
  };

  const filtered = products.filter(
    (p) =>
      p.title.toLowerCase().includes(search.toLowerCase()) ||
      p.sku.toLowerCase().includes(search.toLowerCase()) ||
      p.categoryName.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#132235]">Products &amp; Catalog</h1>
          <p className="text-xs text-[#132235]/65 mt-0.5">
            Create simple or variable products, galleries, SEO metadata, categories, bulk actions, and CSV import/export.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowTaxonomyPanel((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FFFFFF] border border-[#D6E6F2] hover:bg-[#D6E6F2]/50 text-[#132235] rounded-xl transition-colors cursor-pointer"
          >
            <Layers className="w-3.5 h-3.5" />
            Categories &amp; Attributes
          </button>
          <button
            type="button"
            onClick={() => setShowCsvModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FFFFFF] border border-[#D6E6F2] hover:bg-[#D6E6F2]/50 text-[#132235] rounded-xl transition-colors cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" />
            Import CSV
          </button>
          <button
            type="button"
            onClick={() =>
              downloadAuthenticatedCsv('/api/admin/products/export.csv', 'original_maal_products_export.csv').catch((e) =>
                notify(e.message, 'error')
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#FFFFFF] border border-[#D6E6F2] hover:bg-[#D6E6F2]/50 text-[#132235] rounded-xl transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-xl transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Product
          </button>
        </div>
      </div>

      {/* Collapsible Categories, Tags & Attributes Manager */}
      {showTaxonomyPanel && (
        <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-6 grid grid-cols-1 md:grid-cols-3 gap-6 shadow-xs">
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-[#132235]">Product Categories ({categories.length})</h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="New category name"
                className="flex-1 px-3 py-1.5 text-xs border border-[#D6E6F2] rounded-lg focus:outline-none focus:border-[#6EB8E1]"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newCatName.trim()) return;
                  await apiFetch('/api/admin/categories', {
                    method: 'POST',
                    body: JSON.stringify({ name: newCatName.trim(), description: newCatDesc }),
                  });
                  setNewCatName('');
                  setNewCatDesc('');
                  notify('Category added', 'success');
                  loadCatalog();
                  refreshBootstrap();
                }}
                className="px-3 py-1.5 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-lg transition-colors cursor-pointer"
              >
                <FolderPlus className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="space-y-1.5 max-h-36 overflow-y-auto text-xs">
              {categories.map((c) => (
                <div key={c.id} className="flex items-center justify-between py-1 px-2 bg-[#D6E6F2]/40 rounded">
                  <span className="font-medium text-[#132235]">{c.name}</span>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/admin/categories/${c.id}`, { method: 'DELETE' });
                      loadCatalog();
                      refreshBootstrap();
                    }}
                    className="text-[#132235]/50 hover:text-rose-600 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-bold text-[#132235]">Catalog Tags ({tags.length})</h3>
            <div className="flex gap-2">
              <input
                type="text"
                value={newTagName}
                onChange={(e) => setNewTagName(e.target.value)}
                placeholder="e.g. Cordless, Organic"
                className="flex-1 px-3 py-1.5 text-xs border border-[#D6E6F2] rounded-lg focus:outline-none focus:border-[#6EB8E1]"
              />
              <button
                type="button"
                onClick={async () => {
                  if (!newTagName.trim()) return;
                  await apiFetch('/api/admin/tags', { method: 'POST', body: JSON.stringify({ name: newTagName }) });
                  setNewTagName('');
                  loadCatalog();
                }}
                className="px-3 py-1.5 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-lg transition-colors cursor-pointer"
              >
                Add
              </button>
            </div>
            <p className="text-xs text-[#132235]/75 leading-relaxed">
              {tags.map((t) => t.name).join(' · ') || 'No tags yet'}
            </p>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-bold text-[#132235]">Global Attributes ({attributes.length})</h3>
            <div className="space-y-2">
              <input
                type="text"
                value={newAttrName}
                onChange={(e) => setNewAttrName(e.target.value)}
                placeholder="Attribute (e.g. Finish or Size)"
                className="w-full px-3 py-1.5 text-xs border border-[#D6E6F2] rounded-lg focus:outline-none focus:border-[#6EB8E1]"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newAttrValues}
                  onChange={(e) => setNewAttrValues(e.target.value)}
                  placeholder="Values: S, M, L, XL"
                  className="flex-1 px-3 py-1.5 text-xs border border-[#D6E6F2] rounded-lg focus:outline-none focus:border-[#6EB8E1]"
                />
                <button
                  type="button"
                  onClick={async () => {
                    if (!newAttrName.trim()) return;
                    await apiFetch('/api/admin/attributes', {
                      method: 'POST',
                      body: JSON.stringify({ name: newAttrName, values: newAttrValues }),
                    });
                    setNewAttrName('');
                    setNewAttrValues('');
                    loadCatalog();
                  }}
                  className="px-3 py-1.5 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-lg transition-colors cursor-pointer"
                >
                  Save
                </button>
              </div>
            </div>
            <div className="text-xs text-[#132235]/75 space-y-1">
              {attributes.map((a) => (
                <p key={a.id}>
                  <strong>{a.name}:</strong> {(a.values || []).join(', ')}
                </p>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Search & Bulk Actions Bar */}
      <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 shadow-xs">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-[#1B6B99] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by product title, SKU, or category..."
            className="w-full pl-9 pr-3 py-2 text-xs bg-[#D6E6F2]/30 border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
          />
        </div>

        {selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-semibold text-[#132235]">{selectedIds.length} selected:</span>
            <button
              type="button"
              onClick={() => handleBulkAction('publish')}
              className="px-3 py-1.5 bg-[#6EB8E1] text-[#132235] font-bold rounded-lg cursor-pointer"
            >
              Publish
            </button>
            <button
              type="button"
              onClick={() => handleBulkAction('draft')}
              className="px-3 py-1.5 bg-[#D6E6F2] text-[#132235] font-semibold rounded-lg cursor-pointer"
            >
              Set Draft
            </button>
            <button
              type="button"
              onClick={() => handleBulkAction('delete')}
              className="px-3 py-1.5 bg-[#C8ABE6] text-[#132235] font-semibold rounded-lg cursor-pointer"
            >
              Delete
            </button>
          </div>
        )}
      </div>

      {/* Product Table */}
      <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-xs">
            <thead>
              <tr className="bg-[#D6E6F2]/45 border-b border-[#D6E6F2] text-[#132235]/75 text-left">
                <th className="p-3.5 w-8">
                  <input
                    type="checkbox"
                    checked={filtered.length > 0 && selectedIds.length === filtered.length}
                    onChange={(e) =>
                      setSelectedIds(e.target.checked ? filtered.map((p) => p.id) : [])
                    }
                    className="accent-[#6EB8E1]"
                  />
                </th>
                <th className="p-3.5">Product</th>
                <th className="p-3.5">SKU / Type</th>
                <th className="p-3.5">Category</th>
                <th className="p-3.5 text-right">Price</th>
                <th className="p-3.5 text-right">Stock</th>
                <th className="p-3.5">Visibility</th>
                <th className="p-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D6E6F2]">
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-[#132235]/65">
                    Loading catalog...
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr key={p.id} className="hover:bg-[#D6E6F2]/25 transition-colors">
                    <td className="p-3.5">
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(p.id)}
                        onChange={(e) =>
                          setSelectedIds((prev) =>
                            e.target.checked ? [...prev, p.id] : prev.filter((id) => id !== p.id)
                          )
                        }
                        className="accent-[#6EB8E1]"
                      />
                    </td>
                    <td className="p-3.5">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-11 rounded-lg overflow-hidden bg-[#D6E6F2]/35 border border-[#D6E6F2] shrink-0">
                          <SmartImage src={p.featuredImage} alt={p.title} className="w-full h-full object-cover" />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-[#132235] truncate max-w-[240px]">{p.title}</p>
                          <Link
                            to={`/product/${p.slug}`}
                            target="_blank"
                            className="text-[11px] text-[#1B6B99] hover:underline"
                          >
                            /product/{p.slug}
                          </Link>
                        </div>
                      </div>
                    </td>
                    <td className="p-3.5 font-mono text-[#132235]/75">
                      {p.sku} · <span className="capitalize font-sans">{p.productType}</span>
                    </td>
                    <td className="p-3.5 text-[#132235]/75">{p.categoryName}</td>
                    <td className="p-3.5 text-right font-mono tabular-nums">
                      <span className="font-semibold text-[#132235]">
                        {formatMoney(p.effectivePrice, settings.currencySymbol)}
                      </span>
                      {p.salePrice !== null && p.salePrice < p.regularPrice && (
                        <span className="block text-[10px] text-[#132235]/50 line-through">
                          {formatMoney(p.regularPrice, settings.currencySymbol)}
                        </span>
                      )}
                    </td>
                    <td className="p-3.5 text-right font-mono tabular-nums">
                      <span className={p.stockQuantity <= 5 ? 'text-[#1B6B99] font-bold' : 'text-[#132235]'}>
                        {p.stockQuantity}
                      </span>
                    </td>
                    <td className="p-3.5 capitalize font-medium text-[#132235]/80">{p.visibility}</td>
                    <td className="p-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(p)}
                          title="Edit Product"
                          className="p-1.5 text-[#132235]/75 hover:text-[#1B6B99] rounded-lg hover:bg-[#D6E6F2]/50 cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDuplicate(p.id)}
                          title="Duplicate Product"
                          className="p-1.5 text-[#132235]/75 hover:text-[#1B6B99] rounded-lg hover:bg-[#D6E6F2]/50 cursor-pointer"
                        >
                          <Copy className="w-3.5 h-3.5" />
                        </button>
                        {confirmDeleteId === p.id ? (
                          <button
                            type="button"
                            onClick={() => handleDelete(p.id)}
                            className="px-2 py-1 text-[11px] font-bold bg-[#C8ABE6] text-[#132235] rounded cursor-pointer"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(p.id)}
                            title="Delete Product"
                            className="p-1.5 text-[#132235]/50 hover:text-rose-600 rounded-lg hover:bg-[#C8ABE6]/25 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CSV Import Modal */}
      {showCsvModal && (
        <div className="fixed inset-0 z-50 bg-[#132235]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleImportCsv} className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl max-w-xl w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-bold text-[#132235]">Bulk Import Products via CSV</h2>
              <button type="button" onClick={() => setShowCsvModal(false)} className="text-[#132235]/60 hover:text-[#132235] cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-[#132235]/65">
              Columns: <code className="font-mono">Title,SKU,RegularPrice,SalePrice,StockQuantity,Visibility</code>
            </p>
            <textarea
              rows={6}
              value={csvText}
              onChange={(e) => setCsvText(e.target.value)}
              className="w-full p-3 text-xs font-mono border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowCsvModal(false)}
                className="px-4 py-2 text-xs font-semibold text-[#132235]/75 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-xl transition-colors cursor-pointer"
              >
                Run CSV Import
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Full Product Add / Edit Modal */}
      {editorOpen && (
        <div className="fixed inset-0 z-50 bg-[#132235]/50 backdrop-blur-xs flex justify-end">
          <form
            onSubmit={handleSaveProduct}
            className="bg-[#FFFFFF] w-full max-w-3xl h-full overflow-y-auto p-4 sm:p-8 space-y-6 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-4 border-b border-[#D6E6F2]">
              <h2 className="font-display text-xl font-bold text-[#132235]">
                {editingId ? 'Edit Product' : 'Create New Product'}
              </h2>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="p-2 text-[#132235]/60 hover:text-[#132235] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Product Title *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Custom URL Slug</label>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="auto-generated-from-title"
                  className="w-full px-3.5 py-2 text-xs font-mono border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Master SKU *</label>
                <input
                  type="text"
                  required
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs font-mono border border-slate-300 rounded-xl uppercase"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Product Architecture</label>
                <select
                  value={productType}
                  onChange={(e) => setProductType(e.target.value as 'simple' | 'variable')}
                  className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                >
                  <option value="simple">Simple Product</option>
                  <option value="variable">Variable Product (Size / Color / Finish)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                >
                  <option value="">Uncategorized</option>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Regular Price *</label>
                <input
                  type="number"
                  step="0.01"
                  required
                  value={regularPrice}
                  onChange={(e) => setRegularPrice(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-xl"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Sale Price (Optional)</label>
                <input
                  type="number"
                  step="0.01"
                  value={salePrice}
                  onChange={(e) => setSalePrice(e.target.value)}
                  placeholder="Leave empty for no discount"
                  className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-xl"
                />
              </div>

              {productType === 'simple' && (
                <>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Stock Quantity</label>
                    <input
                      type="number"
                      value={stockQuantity}
                      onChange={(e) => setStockQuantity(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-xl"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Low-Stock Alert Threshold</label>
                    <input
                      type="number"
                      value={lowStockThreshold}
                      onChange={(e) => setLowStockThreshold(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm font-mono border border-slate-300 rounded-xl"
                    />
                  </div>
                </>
              )}
            </div>

            {/* Variable Product Variations Builder */}
            {productType === 'variable' && (
              <div className="bg-[#D6E6F2]/40 border border-[#6EB8E1]/35 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold text-[#132235]">Product Variations (SKU, Attribute, Price &amp; Stock)</p>
                  <button
                    type="button"
                    onClick={() =>
                      setVariations((prev) => [
                        ...prev,
                        {
                          sku: `${sku}-V${prev.length + 1}`,
                          attrKey: 'Color',
                          attrVal: 'Obsidian',
                          regularPrice,
                          salePrice,
                          stockQuantity: '12',
                          imageUrl: images.find((im) => im.isFeatured)?.url || images[0]?.url || '',
                        },
                      ])
                    }
                    className="px-3 py-1 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-lg transition-colors cursor-pointer"
                  >
                    + Add Variation
                  </button>
                </div>
                {variations.map((v, idx) => (
                  <div key={idx} className="grid grid-cols-2 sm:grid-cols-6 gap-2 bg-white p-2.5 rounded-xl border border-slate-200">
                    <input
                      type="text"
                      value={v.attrKey}
                      onChange={(e) =>
                        setVariations((prev) => prev.map((it, i) => (i === idx ? { ...it, attrKey: e.target.value } : it)))
                      }
                      placeholder="Attr (Size)"
                      className="px-2 py-1.5 text-xs border border-slate-300 rounded"
                    />
                    <input
                      type="text"
                      value={v.attrVal}
                      onChange={(e) =>
                        setVariations((prev) => prev.map((it, i) => (i === idx ? { ...it, attrVal: e.target.value } : it)))
                      }
                      placeholder="Value (Large)"
                      className="px-2 py-1.5 text-xs border border-slate-300 rounded"
                    />
                    <input
                      type="text"
                      value={v.sku}
                      onChange={(e) =>
                        setVariations((prev) => prev.map((it, i) => (i === idx ? { ...it, sku: e.target.value } : it)))
                      }
                      placeholder="SKU"
                      className="px-2 py-1.5 text-xs font-mono border border-slate-300 rounded"
                    />
                    <input
                      type="number"
                      value={v.regularPrice}
                      onChange={(e) =>
                        setVariations((prev) => prev.map((it, i) => (i === idx ? { ...it, regularPrice: e.target.value } : it)))
                      }
                      placeholder="Price"
                      className="px-2 py-1.5 text-xs font-mono border border-slate-300 rounded"
                    />
                    <input
                      type="number"
                      value={v.stockQuantity}
                      onChange={(e) =>
                        setVariations((prev) => prev.map((it, i) => (i === idx ? { ...it, stockQuantity: e.target.value } : it)))
                      }
                      placeholder="Stock"
                      className="px-2 py-1.5 text-xs font-mono border border-slate-300 rounded"
                    />
                    <button
                      type="button"
                      onClick={() => setVariations((prev) => prev.filter((_, i) => i !== idx))}
                      className="text-xs text-rose-600 font-semibold cursor-pointer"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Image Gallery Manager */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-700">Product Gallery &amp; Featured Image</label>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={toggleMediaPicker}
                    className="px-3 py-1.5 text-xs font-semibold bg-[#D6E6F2]/55 hover:bg-[#D6E6F2] text-[#132235] rounded-lg cursor-pointer transition-colors"
                  >
                    {showMediaPicker ? 'Hide Media Library' : 'Pick from Media Library'}
                  </button>
                  <label className="px-3 py-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-lg cursor-pointer">
                    {uploadingImg ? 'Uploading...' : '+ Upload Image File(s)'}
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      disabled={uploadingImg}
                      onChange={(e) => {
                        if (e.target.files?.length) {
                          handleUploadProductFiles(e.target.files);
                          e.target.value = '';
                        }
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {showMediaPicker && (
                <div className="p-3 bg-[#D6E6F2]/25 border border-[#D6E6F2] rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-[#132235]">
                      Click any library image to add it to this product
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowMediaPicker(false)}
                      className="text-[11px] text-[#1B6B99] font-semibold cursor-pointer"
                    >
                      Close
                    </button>
                  </div>
                  {loadingMediaPicker ? (
                    <p className="text-xs text-[#132235]/60 py-3 text-center">Loading media library...</p>
                  ) : mediaLibraryItems.length === 0 ? (
                    <p className="text-xs text-[#132235]/60 py-3 text-center">
                      No uploaded media files yet. Upload one using "+ Upload Image File(s)".
                    </p>
                  ) : (
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-2 max-h-44 overflow-y-auto">
                      {mediaLibraryItems.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setImages((prev) => {
                              if (prev.some((im) => im.url === m.file_url)) return prev;
                              const hasFeatured = prev.some((im) => im.isFeatured);
                              return [
                                ...prev,
                                {
                                  url: m.file_url,
                                  altText: m.alt_text || title || m.file_name,
                                  isFeatured: !hasFeatured,
                                },
                              ];
                            });
                            notify('Added image from Media Library', 'info');
                          }}
                          className="border border-[#D6E6F2] rounded-lg overflow-hidden bg-white hover:border-[#6EB8E1] transition-colors cursor-pointer text-left"
                        >
                          <SmartImage src={m.file_url} alt={m.alt_text || m.file_name} className="w-full h-14 object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Or paste image URL and press Enter..."
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      const val = (e.target as HTMLInputElement).value.trim();
                      if (val) {
                        setImages((prev) => [
                          ...prev,
                          {
                            url: val,
                            altText: title || 'Product image',
                            isFeatured: !prev.some((im) => im.isFeatured),
                          },
                        ]);
                        (e.target as HTMLInputElement).value = '';
                      }
                    }
                  }}
                  className="flex-1 px-3 py-2 text-xs border border-slate-300 rounded-xl"
                />
              </div>
              {images.length > 0 && (
                <>
                  <div className="grid grid-cols-3 sm:grid-cols-5 gap-3">
                    {images.map((img, idx) => (
                      <div
                        key={`${img.url}-${idx}`}
                        className={`relative border rounded-xl overflow-hidden group ${
                          img.isFeatured ? 'border-[#1B6B99] ring-1 ring-[#6EB8E1]' : 'border-slate-200'
                        }`}
                      >
                        <SmartImage src={img.url} alt={img.altText} className="w-full h-20 object-cover" />
                        <div className="p-1.5 flex items-center justify-between bg-white text-[10px]">
                          <button
                            type="button"
                            onClick={() =>
                              setImages((prev) => {
                                const picked = prev[idx];
                                if (!picked) return prev;
                                const rest = prev
                                  .filter((_, i) => i !== idx)
                                  .map((it) => ({ ...it, isFeatured: false }));
                                return [{ ...picked, isFeatured: true }, ...rest];
                              })
                            }
                            className={`font-semibold cursor-pointer ${
                              img.isFeatured ? 'text-[#1B6B99]' : 'text-slate-500 hover:text-[#132235]'
                            }`}
                          >
                            {img.isFeatured ? 'Featured' : 'Set Main'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setImages((prev) => {
                                const next = prev.filter((_, i) => i !== idx);
                                if (next.length > 0 && !next.some((it) => it.isFeatured)) {
                                  next[0] = { ...next[0], isFeatured: true };
                                }
                                return next;
                              })
                            }
                            className="text-rose-600 font-bold px-1 cursor-pointer"
                            aria-label="Remove product image"
                          >
                            ×
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                  <p className="text-[11px] text-[#132235]/60">
                    Click <strong>Save Product Changes</strong> below after updating or reordering gallery images.
                  </p>
                </>
              )}
            </div>

            {/* Descriptions */}
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Short Summary</label>
                <input
                  type="text"
                  value={shortDescription}
                  onChange={(e) => setShortDescription(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Full Description (HTML or Text)</label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full px-3.5 py-2 text-xs border border-slate-300 rounded-xl"
                />
              </div>
            </div>

            {/* Technical Specifications */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-[#132235]">Specifications</label>
                <button
                  type="button"
                  onClick={() => setSpecs((prev) => [...prev, { label: '', value: '' }])}
                  className="text-xs font-semibold text-[#1B6B99] cursor-pointer"
                >
                  + Add Spec Row
                </button>
              </div>
              {specs.map((sp, i) => (
                <div key={i} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={sp.label}
                    onChange={(e) =>
                      setSpecs((prev) => prev.map((r, idx) => (idx === i ? { ...r, label: e.target.value } : r)))
                    }
                    placeholder="Label (e.g. Battery Life)"
                    className="w-full sm:w-1/3 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                  <input
                    type="text"
                    value={sp.value}
                    onChange={(e) =>
                      setSpecs((prev) => prev.map((r, idx) => (idx === i ? { ...r, value: e.target.value } : r)))
                    }
                    placeholder="Value (e.g. 48 Hours)"
                    className="w-full sm:flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              ))}
            </div>

            {/* Merchandising Flags, Visibility & SEO */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-3 border-t border-slate-200">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Visibility Status</label>
                <select
                  value={visibility}
                  onChange={(e) => setVisibility(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl bg-white"
                >
                  <option value="published">Published (Live)</option>
                  <option value="draft">Draft (Hidden)</option>
                  <option value="scheduled">Scheduled Publish</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Tags (comma separated)</label>
                <input
                  type="text"
                  value={tagsInput}
                  onChange={(e) => setTagsInput(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                />
              </div>

              {visibility === 'scheduled' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Scheduled Publish Date</label>
                  <input
                    type="datetime-local"
                    value={publishAt}
                    onChange={(e) => setPublishAt(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                  />
                </div>
              )}

              <div className="sm:col-span-2 flex flex-wrap gap-4 text-xs font-medium text-slate-700">
                <label className="inline-flex items-center gap-1.5">
                  <input type="checkbox" checked={isFeatured} onChange={(e) => setIsFeatured(e.target.checked)} />
                  Featured Highlight
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input type="checkbox" checked={isBestSeller} onChange={(e) => setIsBestSeller(e.target.checked)} />
                  Best Seller
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input type="checkbox" checked={isNewArrival} onChange={(e) => setIsNewArrival(e.target.checked)} />
                  New Arrival
                </label>
                <label className="inline-flex items-center gap-1.5">
                  <input type="checkbox" checked={isTrending} onChange={(e) => setIsTrending(e.target.checked)} />
                  Trending Now
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">SEO Title</label>
                <input
                  type="text"
                  value={seoTitle}
                  onChange={(e) => setSeoTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Meta Description</label>
                <input
                  type="text"
                  value={metaDescription}
                  onChange={(e) => setMetaDescription(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-xl"
                />
              </div>
            </div>

            <div className="sticky bottom-0 bg-[#FFFFFF] flex justify-end gap-3 pt-4 pb-2 border-t border-[#D6E6F2] z-10">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="px-4 py-2.5 text-xs font-semibold text-[#132235]/75 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={uploadingImg}
                className="px-6 py-2.5 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] disabled:opacity-60 text-[#132235] rounded-xl transition-colors cursor-pointer"
              >
                {uploadingImg ? 'Uploading Image...' : editingId ? 'Save Product Changes' : 'Publish Product'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 3. INVENTORY MANAGEMENT & MOVEMENT LEDGER
// ============================================================================
export function AdminInventoryPage() {
  const { notify } = useStore();
  const [inventory, setInventory] = useState<any[]>([]);
  const [transactions, setTransactions] = useState<any[]>([]);
  const [filterMode, setFilterMode] = useState<'all' | 'low' | 'out'>('all');
  const [adjustingItem, setAdjustingItem] = useState<any>(null);
  const [changeAmount, setChangeAmount] = useState('10');
  const [threshold, setThreshold] = useState('5');
  const [reason, setReason] = useState('restock_shipment');
  const [notes, setNotes] = useState('');

  const loadInventory = useCallback(async () => {
    try {
      const res = await apiFetch('/api/admin/inventory');
      setInventory(res.inventory || []);
      setTransactions(res.transactions || []);
    } catch (err: any) {
      notify(err.message || 'Unable to load inventory', 'error');
    }
  }, [notify]);

  useEffect(() => {
    loadInventory();
  }, [loadInventory]);

  const handleAdjust = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adjustingItem) return;
    try {
      await apiFetch('/api/admin/inventory/adjust', {
        method: 'POST',
        body: JSON.stringify({
          inventoryId: adjustingItem.id,
          changeAmount: Number(changeAmount),
          lowStockThreshold: Number(threshold),
          reason,
          notes,
        }),
      });
      notify(`Updated stock for ${adjustingItem.sku}`, 'success');
      setAdjustingItem(null);
      setNotes('');
      await loadInventory();
    } catch (err: any) {
      notify(err.message || 'Stock adjustment failed', 'error');
    }
  };

  const filteredInv = inventory.filter((i) => {
    if (filterMode === 'out') return i.stock_quantity <= 0;
    if (filterMode === 'low') return i.stock_quantity > 0 && i.stock_quantity <= i.low_stock_threshold;
    return true;
  });

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#132235]">Inventory &amp; Stock Ledger</h1>
          <p className="text-xs text-[#132235]/65 mt-0.5">
            ACID-validated stock levels. Automatically decremented on checkout and restored on eligible cancellations or refunds.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'all', label: `All SKUs (${inventory.length})` },
            {
              id: 'low',
              label: `Low Stock (${inventory.filter((i) => i.stock_quantity > 0 && i.stock_quantity <= i.low_stock_threshold).length})`,
            },
            { id: 'out', label: `Out of Stock (${inventory.filter((i) => i.stock_quantity <= 0).length})` },
          ].map((f) => (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterMode(f.id as any)}
              className={`px-3.5 py-2 text-xs font-semibold rounded-xl transition-colors cursor-pointer ${
                filterMode === f.id
                  ? 'bg-[#6EB8E1] text-[#132235] font-bold'
                  : 'bg-[#FFFFFF] border border-[#D6E6F2] text-[#132235]/80 hover:bg-[#D6E6F2]/50'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Stock Overview Table */}
      <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl overflow-hidden shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[600px] text-xs">
            <thead>
              <tr className="bg-[#D6E6F2]/45 border-b border-[#D6E6F2] text-[#132235]/75 text-left">
                <th className="p-3.5">SKU</th>
                <th className="p-3.5">Product &amp; Variant</th>
                <th className="p-3.5 text-right">Available Stock</th>
                <th className="p-3.5 text-right">Low Threshold</th>
                <th className="p-3.5">Health</th>
                <th className="p-3.5 text-right">Adjust</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D6E6F2]">
              {filteredInv.map((item) => {
                const varLabel = Object.entries(item.variationAttributes || {})
                  .map(([k, v]) => `${k}: ${v}`)
                  .join(', ');
                const isOut = item.stock_quantity <= 0;
                const isLow = !isOut && item.stock_quantity <= item.low_stock_threshold;
                return (
                  <tr key={item.id} className="hover:bg-[#D6E6F2]/25 transition-colors">
                    <td className="p-3.5 font-mono font-semibold text-[#132235]">{item.sku}</td>
                    <td className="p-3.5">
                      <p className="font-semibold text-[#132235]">{item.product_title}</p>
                      {varLabel && <p className="text-[11px] text-[#132235]/60">{varLabel}</p>}
                    </td>
                    <td className="p-3.5 text-right font-mono font-bold text-sm tabular-nums">{item.stock_quantity}</td>
                    <td className="p-3.5 text-right font-mono text-[#132235]/65 tabular-nums">{item.low_stock_threshold}</td>
                    <td className="p-3.5">
                      {isOut ? (
                        <span className="inline-flex items-center gap-1 text-rose-700 font-semibold">
                          <AlertTriangle className="w-3.5 h-3.5" /> Out of Stock
                        </span>
                      ) : isLow ? (
                        <span className="text-[#1B6B99] font-semibold">Low Stock Alert</span>
                      ) : (
                        <span className="text-[#132235]/80 font-medium">Optimal</span>
                      )}
                    </td>
                    <td className="p-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setAdjustingItem(item);
                          setThreshold(String(item.low_stock_threshold));
                          setChangeAmount('10');
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-lg transition-colors cursor-pointer"
                      >
                        <SlidersHorizontal className="w-3 h-3" />
                        Adjust
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stock Movement History */}
      <div className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-4 sm:p-6 space-y-4 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-bold text-[#132235]">Stock Movement History</h2>
          <button
            type="button"
            onClick={loadInventory}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1B6B99] hover:underline cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh Ledger
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-xs">
            <thead>
              <tr className="border-b border-[#D6E6F2] text-[#132235]/65 text-left">
                <th className="pb-2.5">Timestamp</th>
                <th className="pb-2.5">SKU / Product</th>
                <th className="pb-2.5">Reason</th>
                <th className="pb-2.5 text-right">Delta</th>
                <th className="pb-2.5 text-right">New Qty</th>
                <th className="pb-2.5">Notes / Order</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#D6E6F2]">
              {transactions.map((t) => (
                <tr key={t.id}>
                  <td className="py-2.5 font-mono text-[#132235]/60 tabular-nums">
                    {new Date(t.created_at).toLocaleString()}
                  </td>
                  <td className="py-2.5">
                    <span className="font-mono font-semibold text-[#132235]">{t.sku}</span> · {t.product_title}
                  </td>
                  <td className="py-2.5 capitalize text-[#132235]/75">{String(t.reason).replace(/_/g, ' ')}</td>
                  <td
                    className={`py-2.5 text-right font-mono font-bold tabular-nums ${
                      t.change_amount >= 0 ? 'text-[#1B6B99]' : 'text-rose-700'
                    }`}
                  >
                    {t.change_amount > 0 ? `+${t.change_amount}` : t.change_amount}
                  </td>
                  <td className="py-2.5 text-right font-mono tabular-nums">{t.new_quantity}</td>
                  <td className="py-2.5 text-[#132235]/65">
                    {t.order_number ? `Order ${t.order_number} · ` : ''}
                    {t.notes}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Adjust Stock Modal */}
      {adjustingItem && (
        <div className="fixed inset-0 z-50 bg-[#132235]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleAdjust} className="bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="font-display text-lg font-bold text-[#132235]">
              Adjust Stock · {adjustingItem.sku}
            </h3>
            <p className="text-xs text-[#132235]/65">
              Current available stock: <strong className="font-mono">{adjustingItem.stock_quantity}</strong> units
            </p>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#132235] mb-1">Quantity Delta (+/-)</label>
                <input
                  type="number"
                  required
                  value={changeAmount}
                  onChange={(e) => setChangeAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#132235] mb-1">Low-Stock Threshold</label>
                <input
                  type="number"
                  required
                  value={threshold}
                  onChange={(e) => setThreshold(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#132235] mb-1">Adjustment Reason</label>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-[#D6E6F2] rounded-xl bg-[#FFFFFF] focus:outline-none focus:border-[#6EB8E1]"
              >
                <option value="restock_shipment">Warehouse Restock Shipment</option>
                <option value="cycle_count">Physical Cycle Count Audit</option>
                <option value="damaged_writeoff">Damaged / Write-Off</option>
                <option value="manual_adjustment">Manual Correction</option>
              </select>
            </div>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Reference PO# or audit note..."
              className="w-full px-3 py-2 text-xs border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdjustingItem(null)}
                className="px-4 py-2 text-xs font-semibold text-[#132235]/75 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-xl transition-colors cursor-pointer"
              >
                Commit Stock Update
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 4. COUPON & DISCOUNT MANAGEMENT
// ============================================================================
export function AdminCouponsPage() {
  const { settings, notify } = useStore();
  const [coupons, setCoupons] = useState<any[]>([]);
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed' | 'free_shipping'>('percentage');
  const [discountValue, setDiscountValue] = useState('15');
  const [minPurchaseAmount, setMinPurchaseAmount] = useState('0');
  const [maxDiscountAmount, setMaxDiscountAmount] = useState('');
  const [usageLimit, setUsageLimit] = useState('');
  const [perCustomerLimit, setPerCustomerLimit] = useState('1');
  const [expiresAt, setExpiresAt] = useState('');

  const loadCoupons = useCallback(async () => {
    const res = await apiFetch('/api/admin/coupons');
    setCoupons(res.coupons || []);
  }, []);

  useEffect(() => {
    loadCoupons();
  }, [loadCoupons]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code,
          description,
          discountType,
          discountValue: Number(discountValue),
          minPurchaseAmount: Number(minPurchaseAmount),
          maxDiscountAmount: maxDiscountAmount ? Number(maxDiscountAmount) : null,
          usageLimit: usageLimit ? Number(usageLimit) : null,
          perCustomerLimit: Number(perCustomerLimit),
          expiresAt: expiresAt || null,
        }),
      });
      setCode('');
      setDescription('');
      notify('Coupon created & live at checkout', 'success');
      await loadCoupons();
    } catch (err: any) {
      notify(err.message || 'Could not create coupon', 'error');
    }
  };

  const toggleActive = async (c: any) => {
    await apiFetch(`/api/admin/coupons/${c.id}`, {
      method: 'PUT',
      body: JSON.stringify({ isActive: !c.is_active }),
    });
    loadCoupons();
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#132235]">Coupons &amp; Promotional Rules</h1>
        <p className="text-xs text-[#132235]/65 mt-0.5">
          Configure percentage, fixed-amount, and free-shipping codes with usage caps, expiry dates, and minimum spend thresholds.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleCreate}
          className="lg:col-span-4 bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl p-6 space-y-3.5 shadow-xs"
        >
          <h2 className="font-display text-base font-bold text-[#132235]">Create Promo Code</h2>
          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="CODE (e.g. ORIGINAL25)"
            className="w-full px-3.5 py-2 text-xs font-mono border border-[#D6E6F2] rounded-xl uppercase focus:outline-none focus:border-[#6EB8E1]"
          />
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Customer-facing description"
            className="w-full px-3.5 py-2 text-xs border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as any)}
              className="px-3 py-2 text-xs border border-[#D6E6F2] rounded-xl bg-[#FFFFFF] focus:outline-none focus:border-[#6EB8E1]"
            >
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed Amount</option>
              <option value="free_shipping">Free Shipping</option>
            </select>
            <input
              type="number"
              disabled={discountType === 'free_shipping'}
              value={discountValue}
              onChange={(e) => setDiscountValue(e.target.value)}
              placeholder="Value"
              className="px-3 py-2 text-xs font-mono border border-[#D6E6F2] rounded-xl focus:outline-none focus:border-[#6EB8E1]"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-[#132235]/65 mb-1">Min Spend</label>
              <input
                type="number"
                value={minPurchaseAmount}
                onChange={(e) => setMinPurchaseAmount(e.target.value)}
                className="w-full px-3 py-1.5 text-xs font-mono border border-[#D6E6F2] rounded-lg focus:outline-none focus:border-[#6EB8E1]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#132235]/65 mb-1">Max Discount Cap</label>
              <input
                type="number"
                value={maxDiscountAmount}
                onChange={(e) => setMaxDiscountAmount(e.target.value)}
                placeholder="No cap"
                className="w-full px-3 py-1.5 text-xs font-mono border border-[#D6E6F2] rounded-lg focus:outline-none focus:border-[#6EB8E1]"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] text-[#132235]/65 mb-1">Global Usage Limit</label>
              <input
                type="number"
                value={usageLimit}
                onChange={(e) => setUsageLimit(e.target.value)}
                placeholder="Unlimited"
                className="w-full px-3 py-1.5 text-xs font-mono border border-[#D6E6F2] rounded-lg focus:outline-none focus:border-[#6EB8E1]"
              />
            </div>
            <div>
              <label className="block text-[11px] text-[#132235]/65 mb-1">Per-Customer Limit</label>
              <input
                type="number"
                value={perCustomerLimit}
                onChange={(e) => setPerCustomerLimit(e.target.value)}
                className="w-full px-3 py-1.5 text-xs font-mono border border-[#D6E6F2] rounded-lg focus:outline-none focus:border-[#6EB8E1]"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] text-[#132235]/65 mb-1">Expiry Date (Optional)</label>
            <input
              type="date"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="w-full px-3 py-1.5 text-xs font-mono border border-[#D6E6F2] rounded-lg focus:outline-none focus:border-[#6EB8E1]"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 text-xs font-bold bg-[#6EB8E1] hover:bg-[#C8ABE6] text-[#132235] rounded-xl transition-colors cursor-pointer"
          >
            Create Coupon Code
          </button>
        </form>

        <div className="lg:col-span-8 bg-[#FFFFFF] border border-[#D6E6F2] rounded-2xl overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-xs">
              <thead>
                <tr className="bg-[#D6E6F2]/45 border-b border-[#D6E6F2] text-[#132235]/75 text-left">
                  <th className="p-3.5">Code</th>
                  <th className="p-3.5">Rule</th>
                  <th className="p-3.5 text-right">Min Spend</th>
                  <th className="p-3.5 text-right">Redemptions</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#D6E6F2]">
                {coupons.map((c) => (
                  <tr key={c.id} className="hover:bg-[#D6E6F2]/25 transition-colors">
                    <td className="p-3.5">
                      <p className="font-mono font-bold text-[#132235]">{c.code}</p>
                      <p className="text-[11px] text-[#132235]/65">{c.description}</p>
                    </td>
                    <td className="p-3.5 font-mono text-[#132235]/85">
                      {c.discount_type === 'percentage'
                        ? `${c.discount_value}% OFF`
                        : c.discount_type === 'fixed'
                        ? `${formatMoney(c.discount_value, settings.currencySymbol)} OFF`
                        : 'FREE SHIPPING'}
                    </td>
                    <td className="p-3.5 text-right font-mono tabular-nums">
                      {formatMoney(Number(c.min_purchase_amount || 0), settings.currencySymbol)}
                    </td>
                    <td className="p-3.5 text-right font-mono tabular-nums">
                      {c.used_count} {c.usage_limit ? `/ ${c.usage_limit}` : ''}
                    </td>
                    <td className="p-3.5">
                      <button
                        type="button"
                        onClick={() => toggleActive(c)}
                        className={`font-semibold cursor-pointer ${
                          c.is_active ? 'text-[#1B6B99]' : 'text-[#132235]/45'
                        }`}
                      >
                        {c.is_active ? 'Active' : 'Paused'}
                      </button>
                    </td>
                    <td className="p-3.5 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/coupons/${c.id}`, { method: 'DELETE' });
                          loadCoupons();
                        }}
                        className="text-[#132235]/50 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
