/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { StoreProvider } from './context/StoreContext';
import { StorefrontLayout } from './components/StorefrontLayout';

// Storefront Pages
import { HomePage } from './pages/HomePage';
import { ShopPage } from './pages/ShopPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import {
  CheckoutPage,
  HostedGatewayPage,
  OrderConfirmationPage,
  PublicTrackOrderPage,
} from './pages/CheckoutPages';
import { BlogListPage, BlogPostPage, CmsPageView } from './pages/ContentPages';

// Auth & Customer Portal Pages
import { ActivateAccountPage, LoginPage, RegisterPage } from './pages/AuthPages';
import { CustomerPortalPage } from './pages/CustomerPortal';

// Admin Console Pages
import { AdminLayout } from './pages/admin/AdminLayout';
import {
  AdminCouponsPage,
  AdminInventoryPage,
  AdminOverviewPage,
  AdminProductsPage,
} from './pages/admin/AdminOverviewAndCatalog';
import { AdminCustomersPage, AdminOrdersPage } from './pages/admin/AdminOrdersAndCustomers';
import {
  AdminAnalyticsPage,
  AdminCmsPage,
  AdminRolesPage,
  AdminSettingsPage,
  AdminSupportPage,
} from './pages/admin/AdminCmsAndSettings';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <BrowserRouter>
      <StoreProvider>
        <ScrollToTop />
        <Routes>
          {/* Public Storefront & Customer Portal Shell */}
          <Route element={<StorefrontLayout />}>
            <Route path="/" element={<HomePage />} />
            <Route path="/shop" element={<ShopPage />} />
            <Route path="/category/:slug" element={<ShopPage />} />
            <Route path="/wishlist" element={<ShopPage />} />
            <Route path="/product/:slug" element={<ProductDetailPage />} />

            {/* Checkout & Order Tracking */}
            <Route path="/checkout" element={<CheckoutPage />} />
            <Route path="/checkout/gateway/:paymentId" element={<HostedGatewayPage />} />
            <Route path="/order-confirmation/:orderNumber" element={<OrderConfirmationPage />} />
            <Route path="/track-order" element={<PublicTrackOrderPage />} />

            {/* Editorial Blog & Dynamic CMS Pages */}
            <Route path="/blog" element={<BlogListPage />} />
            <Route path="/blog/:slug" element={<BlogPostPage />} />
            <Route path="/page/:slug" element={<CmsPageView />} />

            {/* Authentication & Post-Checkout Account Setup */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/activate-account" element={<ActivateAccountPage />} />
            <Route path="/reset-password" element={<ActivateAccountPage />} />

            {/* Protected Customer Portal */}
            <Route path="/account" element={<CustomerPortalPage />} />
            <Route path="/account/orders" element={<CustomerPortalPage />} />
            <Route path="/account/orders/:orderNumber" element={<CustomerPortalPage />} />
            <Route path="/account/support" element={<CustomerPortalPage />} />
            <Route path="/account/notifications" element={<CustomerPortalPage />} />
            <Route path="/account/settings" element={<CustomerPortalPage />} />
          </Route>

          {/* Separate Secure Admin Console */}
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<AdminOverviewPage />} />
            <Route path="products" element={<AdminProductsPage />} />
            <Route path="inventory" element={<AdminInventoryPage />} />
            <Route path="coupons" element={<AdminCouponsPage />} />
            <Route path="orders" element={<AdminOrdersPage />} />
            <Route path="customers" element={<AdminCustomersPage />} />
            <Route path="cms" element={<AdminCmsPage />} />
            <Route path="support" element={<AdminSupportPage />} />
            <Route path="analytics" element={<AdminAnalyticsPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
            <Route path="roles" element={<AdminRolesPage />} />
          </Route>

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </StoreProvider>
    </BrowserRouter>
  );
}
