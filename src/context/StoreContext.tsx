import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiFetch, getAuthToken, setAuthToken } from '../lib/api';
import {
  AuthUser,
  CartItem,
  PaymentGatewayPublic,
  Product,
  ProductCategory,
  ProductVariation,
  ShippingMethod,
  StoreSettings,
} from '../types';

export interface ToastMessage {
  id: string;
  type: 'success' | 'error' | 'info';
  title: string;
  description?: string;
}

interface StoreContextValue {
  settings: StoreSettings;
  categories: ProductCategory[];
  shippingMethods: ShippingMethod[];
  paymentGateways: PaymentGatewayPublic[];
  cmsPages: Array<{ title: string; slug: string; template: string }>;
  bootstrapLoading: boolean;
  refreshBootstrap: () => Promise<void>;

  user: AuthUser | null;
  authLoading: boolean;
  isStaff: boolean;
  loginWithToken: (token: string, user: AuthUser) => void;
  logout: () => void;
  refreshUser: () => Promise<void>;

  cart: CartItem[];
  cartCount: number;
  cartSubtotal: number;
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  addToCart: (product: Product, quantity?: number, variation?: ProductVariation | null, openDrawer?: boolean) => void;
  updateCartQuantity: (key: string, quantity: number) => void;
  removeFromCart: (key: string) => void;
  clearCart: () => void;

  wishlistIds: string[];
  toggleWishlist: (productId: string, title?: string) => void;

  toasts: ToastMessage[];
  notify: (title: string, type?: 'success' | 'error' | 'info', description?: string) => void;
  dismissToast: (id: string) => void;
}

const DEFAULT_SETTINGS: StoreSettings = {
  storeName: 'Original Maal',
  tagline: 'Design-Forward Electronics, Architectural Home & Everyday Apparel',
  logoUrl: '',
  faviconUrl: '',
  businessEmail: 'concierge@originalmaal.com',
  contactPhone: '+92 315 5768121',
  whatsappNumber: '923155768121',
  whatsappCloudEnabled: false,
  whatsappCloudConfigured: false,
  storeAddress: '548 Market Street, San Francisco, CA 94104',
  currencyCode: 'USD',
  currencySymbol: '$',
  timezone: 'America/Los_Angeles',
  taxRatePercent: 8.25,
  announcementBarItems: ['Complimentary Express Tracked Shipping on Orders Over $150'],
  socialLinks: {},
  emailTemplates: {},
  robotsTxt: '',
};

const STAFF_ROLES = new Set([
  'super_admin',
  'store_manager',
  'product_manager',
  'order_manager',
  'content_manager',
  'customer_support',
]);

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [shippingMethods, setShippingMethods] = useState<ShippingMethod[]>([]);
  const [paymentGateways, setPaymentGateways] = useState<PaymentGatewayPublic[]>([]);
  const [cmsPages, setCmsPages] = useState<Array<{ title: string; slug: string; template: string }>>([]);
  const [bootstrapLoading, setBootstrapLoading] = useState(true);

  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem('verve_cart_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [isCartOpen, setIsCartOpen] = useState(false);

  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('verve_wishlist_v1');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (title: string, type: 'success' | 'error' | 'info' = 'success', description?: string) => {
      const id = `${Date.now()}-${Math.random()}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const refreshBootstrap = useCallback(async () => {
    try {
      const data = await apiFetch('/api/store/bootstrap');
      if (data.settings) setSettings(data.settings);
      setCategories(data.categories || []);
      setShippingMethods(data.shippingMethods || []);
      setPaymentGateways(data.paymentGateways || []);
      setCmsPages(data.pages || []);
    } catch (err) {
      console.error('Bootstrap fetch error:', err);
    } finally {
      setBootstrapLoading(false);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const token = getAuthToken();
    if (!token) {
      setUser(null);
      setAuthLoading(false);
      return;
    }
    try {
      const data = await apiFetch('/api/auth/me');
      setUser(data.user || null);
    } catch {
      setAuthToken(null);
      setUser(null);
    } finally {
      setAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshBootstrap();
    refreshUser();
  }, [refreshBootstrap, refreshUser]);

  useEffect(() => {
    try {
      localStorage.setItem('verve_cart_v1', JSON.stringify(cart));
    } catch {
      // Ignore storage quota
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem('verve_wishlist_v1', JSON.stringify(wishlistIds));
    } catch {
      // Ignore storage quota
    }
  }, [wishlistIds]);

  const loginWithToken = useCallback((token: string, nextUser: AuthUser) => {
    setAuthToken(token);
    setUser(nextUser);
  }, []);

  const logout = useCallback(() => {
    setAuthToken(null);
    setUser(null);
    notify('Signed out of your account.', 'info');
  }, [notify]);

  const addToCart = useCallback(
    (product: Product, quantity = 1, variation: ProductVariation | null = null, openDrawer = true) => {
      const chosenVar =
        variation || (product.productType === 'variable' && product.variations.length > 0 ? product.variations[0] : null);

      const maxStock = chosenVar ? chosenVar.stockQuantity : product.stockQuantity;
      if (maxStock <= 0) {
        notify('This item is currently out of stock.', 'error');
        return;
      }

      const key = `${product.id}:${chosenVar ? chosenVar.id : 'base'}`;
      const unitPrice = chosenVar
        ? chosenVar.salePrice !== null && chosenVar.salePrice < chosenVar.regularPrice
          ? chosenVar.salePrice
          : chosenVar.regularPrice
        : product.effectivePrice;
      const regularPrice = chosenVar ? chosenVar.regularPrice : product.regularPrice;
      const variationLabel = chosenVar
        ? Object.entries(chosenVar.attributes)
            .map(([k, v]) => `${k}: ${v}`)
            .join(', ')
        : '';

      setCart((prev) => {
        const existing = prev.find((item) => item.key === key);
        if (existing) {
          const nextQty = Math.min(maxStock, existing.quantity + quantity);
          return prev.map((item) => (item.key === key ? { ...item, quantity: nextQty, maxStock } : item));
        }
        return [
          ...prev,
          {
            key,
            productId: product.id,
            variationId: chosenVar ? chosenVar.id : null,
            categoryId: product.categoryId,
            title: product.title,
            slug: product.slug,
            sku: chosenVar ? chosenVar.sku : product.sku,
            variationLabel,
            unitPrice,
            regularPrice,
            quantity: Math.min(maxStock, quantity),
            maxStock,
            imageUrl: (chosenVar && chosenVar.imageUrl) || product.featuredImage,
          },
        ];
      });

      if (openDrawer) {
        setIsCartOpen(true);
      }
      notify(`Added "${product.title}" to bag`, 'success', variationLabel || undefined);
    },
    [notify]
  );

  const updateCartQuantity = useCallback((key: string, quantity: number) => {
    if (quantity <= 0) {
      setCart((prev) => prev.filter((item) => item.key !== key));
      return;
    }
    setCart((prev) =>
      prev.map((item) => (item.key === key ? { ...item, quantity: Math.min(item.maxStock, quantity) } : item))
    );
  }, []);

  const removeFromCart = useCallback((key: string) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  }, []);

  const clearCart = useCallback(() => {
    setCart([]);
  }, []);

  const toggleWishlist = useCallback(
    (productId: string, title?: string) => {
      setWishlistIds((prev) => {
        const exists = prev.includes(productId);
        const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
        notify(
          exists ? 'Removed from saved wishlist' : `Saved${title ? ` "${title}"` : ''} to wishlist`,
          'info'
        );
        return next;
      });
    },
    [notify]
  );

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);
  const cartSubtotal = useMemo(
    () => Math.round(cart.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0) * 100) / 100,
    [cart]
  );
  const isStaff = Boolean(user && STAFF_ROLES.has(user.roleSlug));

  const value: StoreContextValue = {
    settings,
    categories,
    shippingMethods,
    paymentGateways,
    cmsPages,
    bootstrapLoading,
    refreshBootstrap,
    user,
    authLoading,
    isStaff,
    loginWithToken,
    logout,
    refreshUser,
    cart,
    cartCount,
    cartSubtotal,
    isCartOpen,
    setIsCartOpen,
    addToCart,
    updateCartQuantity,
    removeFromCart,
    clearCart,
    wishlistIds,
    toggleWishlist,
    toasts,
    notify,
    dismissToast,
  };

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
