export interface StoreSettings {
  storeName: string;
  tagline: string;
  logoUrl: string;
  faviconUrl: string;
  businessEmail: string;
  contactPhone: string;
  whatsappNumber: string;
  whatsappCloudEnabled: boolean;
  whatsappCloudConfigured: boolean;
  storeAddress: string;
  currencyCode: string;
  currencySymbol: string;
  timezone: string;
  taxRatePercent: number;
  announcementBarItems: string[];
  socialLinks: Record<string, string>;
  emailTemplates: Record<string, { subject: string; body: string }>;
  robotsTxt: string;
}

export interface ProductCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  image_url: string;
  seo_title?: string;
  meta_description?: string;
  product_count?: number;
}

export interface ProductVariation {
  id: string;
  sku: string;
  attributes: Record<string, string>;
  regularPrice: number;
  salePrice: number | null;
  stockQuantity: number;
  imageUrl: string;
}

export interface ProductImage {
  id: string;
  url: string;
  altText: string;
  isFeatured: boolean;
}

export interface Product {
  id: string;
  title: string;
  slug: string;
  sku: string;
  shortDescription: string;
  description: string;
  productType: 'simple' | 'variable';
  regularPrice: number;
  salePrice: number | null;
  effectivePrice: number;
  discountPercent: number;
  categoryId: string | null;
  categoryName: string;
  categorySlug: string;
  tags: string[];
  attributes: Array<{ name: string; values: string[] }>;
  specifications: Array<{ label: string; value: string }>;
  shippingInfo: string;
  shippingWeightKg: number;
  isFeatured: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  isTrending: boolean;
  visibility: 'published' | 'draft' | 'scheduled';
  featuredImage: string;
  images: ProductImage[];
  variations: ProductVariation[];
  stockQuantity: number;
  inStock: boolean;
  ratingAvg: number;
  reviewCount: number;
  soldCount: number;
  seoTitle: string;
  metaDescription: string;
  canonicalUrl: string;
  ogImageUrl: string;
  isDemo?: boolean;
  createdAt: string;
}

export interface CartItem {
  key: string;
  productId: string;
  variationId: string | null;
  categoryId: string | null;
  title: string;
  slug: string;
  sku: string;
  variationLabel: string;
  unitPrice: number;
  regularPrice: number;
  quantity: number;
  maxStock: number;
  imageUrl: string;
}

export interface ShippingMethod {
  id: string;
  name: string;
  code: string;
  description: string;
  base_fee: number;
  free_shipping_threshold: number | null;
  estimated_days_min: number;
  estimated_days_max: number;
  is_active: number;
}

export interface PaymentGatewayPublic {
  id: string;
  gateway_code: string;
  display_name: string;
  description: string;
  mode: 'test' | 'live';
  public_key: string;
  instructions: string;
}

export interface AuthUser {
  id: string;
  email: string;
  phone: string;
  status: string;
  roleId: string;
  roleSlug: string;
  roleName: string;
  fullName: string;
  permissions: Record<
    string,
    { canView: boolean; canCreate: boolean; canEdit: boolean; canDelete: boolean }
  >;
}

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content_html: string;
  featured_image_url: string;
  featured_image_alt: string;
  category_id: string | null;
  category_name?: string;
  category_slug?: string;
  tags: string[];
  author_name: string;
  status: 'draft' | 'published' | 'scheduled';
  published_at: string | null;
  seo_title: string;
  meta_description: string;
  canonical_url: string;
  og_image_url: string;
  view_count: number;
  is_demo?: number;
  created_at: string;
}

export interface CmsPage {
  id: string;
  title: string;
  slug: string;
  content_html: string;
  featured_image_url: string;
  template: string;
  status: 'draft' | 'published';
  seo_title: string;
  meta_description: string;
  canonical_url: string;
  og_image_url: string;
}
