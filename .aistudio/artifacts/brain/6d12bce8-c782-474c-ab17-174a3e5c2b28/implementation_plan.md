# Verve Market — Full-Stack eCommerce Platform, Visual CMS, Admin Console & Customer Portal

A complete, production-architected multi-category flagship eCommerce ecosystem uniting a vibrant public storefront, a WordPress-grade visual CMS, a role-protected enterprise admin console, and a frictionless customer portal—all backed by real transactional SQL persistence and REST APIs.

## User Review & Critical Decisions

> [!IMPORTANT]
> The architectural choices below reflect your confirmed preferences from our planning interview alongside strict security guardrails for payment processing, credentials, and access control.

- **Confirmed Brand & Store Vertical**: **Verve Market** — an international multi-category lifestyle flagship store spanning Electronics & Audio, Modern Home & Living, Contemporary Apparel, and Everyday Wellness. Demo catalog records will carry an explicit demo marker (`is_demo`) so administrators can distinguish or clear initial seed items at any time without hardcoding UI data.
- **Confirmed Database & Auth Stack**: **External Supabase PostgreSQL, Supabase Auth, and Supabase Storage** wired through server-side environment credentials (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_DB_URL`). To ensure the platform is immediately interactive in preview before secrets are attached, the data access layer includes an automatic transactional SQLite compatibility engine mirroring the exact relational schema, foreign keys, and ACID checkout transactions—switching seamlessly to live Supabase PostgreSQL once environment variables are present.
- **Confirmed Payment Architecture**: **Configurable Multi-Gateway Adapter** supporting Stripe Checkout, PayPal, Razorpay, Bank Transfer, and Cash on Delivery (COD). Raw card numbers and CVVs never touch the application server or database; online card gateways use hosted/tokenized redirect sessions and server-verified webhook/callback signatures, while secret keys remain strictly bound via server environment variables.
- **Confirmed Build Pacing**: **Deliver Core Connected Phases Together First** — establishing the complete database schema, authentication/RBAC, public storefront, cart/checkout, admin management console, visual Tiptap CMS, customer portal, analytics, and WhatsApp/notification pipelines as one cohesive, interconnected platform, followed by focused verification and refinement.

---

## 1. Overview & Core Concept

- **What It Does**: Provides an end-to-end digital commerce platform where every action is live across all surfaces—products and variations published in the Admin Console immediately appear on the Storefront; guest or registered checkouts atomically deduct inventory, generate orders, notify admins, and provision customer accounts via secure activation links; order status and shipment tracking updates immediately reflect in the Customer Portal; and visual CMS articles, custom pages, and structured SEO metadata render dynamically on the public site.
- **Target Personas**:
  - **Public Shoppers**: Browse, search, filter, inspect product variations/galleries/reviews, inquire or order via WhatsApp, apply coupons, and complete fast guest or registered checkout.
  - **Returning Customers**: Activate accounts seamlessly post-purchase via secure token link (no plain-text passwords emailed), track live order progress across 7 visual milestones, download printable invoices, and exchange messages/attachments on support tickets.
  - **Administrative Teams (6 RBAC Roles)**: *Super Admin*, *Store Manager*, *Product Manager*, *Order Manager*, *Content Manager*, and *Customer Support*—each governed by granular backend permission policies and recorded in immutable audit logs.
- **Application Module Breakdown**:
  1. **Storefront Experience Module**: Dynamic homepage, announcement ticker, category mega-navigation, advanced catalog filtering/sorting, rich Product Detail Pages (PDP), slide-over cart, and streamlined checkout.
  2. **Authentication & RBAC Security Module**: Session verification, post-checkout account association and secure password-setup token issuance, 6-tier role permission enforcement, rate limiting, and admin audit logging.
  3. **Catalog & Inventory Engine**: Variable products (size, color, material), gallery management, CSV bulk import/export, SKU tracking, low-stock thresholds, manual stock adjustments, and atomic stock deduction/restoration ledger.
  4. **Order, Shipping & Payment Module**: Multi-gateway payment orchestration, coupon rule validation, tax and shipping calculation, 9-stage order lifecycle management, tracking event logs, refund/cancellation stock restoration, and printable invoices.
  5. **Visual CMS, Pages & SEO Module**: Rich Tiptap block editor (headings, tables, code blocks, media captions, video embeds, internal product/post/page linker with `nofollow`/`sponsored` attributes, HTML source toggle, live preview), custom static page builder, media library, dynamic XML sitemap, `robots.txt` manager, and Schema.org JSON-LD (`Product`, `Article`, `Organization`, `BreadcrumbList`).
  6. **Customer Portal & Support Desk**: Order history, interactive delivery progress tracker with estimated remaining days, invoice generator, and categorized support ticket inbox with file attachments.
  7. **Omnichannel Messaging & Analytics Module**: Customer click-to-chat WhatsApp product/order links, automated Meta WhatsApp Business Cloud API admin order alerts, templated email & in-app notification center, and live database-driven revenue/conversion/cohort reports with CSV & printable PDF export.

---

## 2. User Experience, Frontend Page Structure & Visual Design

### Frontend Page Structure & Key User Flows

- **Public Storefront Surfaces**:
  - *Header & Announcement Bar*: Slim dismissible scrolling news/promo ticker, brand wordmark, category dropdown navigation, instant predictive search bar, wishlist counter, slide-over cart trigger, and account portal entry.
  - *Homepage*: High-impact split campaign hero banner, interactive collection showcase (`Featured`, `Best Sellers`, `New Arrivals`, `Trending`, `Special Offers`), visual category spotlights, promotional mid-page banner, verified customer testimonials, latest blog journal cards, newsletter subscription capture, floating WhatsApp concierge button, and comprehensive multi-column footer.
  - *Catalog & Category Listing*: Faceted sidebar/drawer filtering by category, price range slider, availability, tags, and ratings; sorting by popularity, newest, price, and rating; responsive pagination.
  - *Product Detail Page (PDP)*: Sticky multi-image gallery on the left paired with a contiguous purchase module on the right (title, SKU, regular/sale price with discount savings, attribute swatches for size/color, live stock indicator, quantity stepper, Add to Cart, Buy Now, Wishlist, Share, and pre-filled WhatsApp inquiry/order action), followed by tabbed specifications, shipping policy, customer reviews/ratings submission, upsell/cross-sell bundles, and related products.
  - *Cart, Checkout & Order Confirmation*: Slide-over cart drawer + full checkout view supporting coupon validation, dynamic shipping method selection, tax breakdown, guest or signed-in billing/shipping address entry, payment method selection, and an instant Order Confirmation receipt with order number and one-click account activation notice.
  - *Public Blog & Custom CMS Pages*: Category/tag-filtered journal index, rich article reader with author metadata and structured data, plus dynamic CMS-managed pages (*About Us*, *Contact Us*, *Privacy Policy*, *Terms & Conditions*, *Shipping Policy*, *Return & Refund Policy*, *FAQ*).
- **Customer Portal Surfaces**:
  - *Passwordless / Token Activation & Login*: Clean sign-in, optional pre-purchase registration, password reset, and one-click post-checkout password setup screen.
  - *Dashboard Overview, My Orders & Visual Order Tracker*: KPI summary (total, active, completed orders, pending payments), detailed order receipts, downloadable/printable tax invoices, and a 7-step visual timeline (*Order Placed → Confirmed → Processing → Packed → Shipped → Out for Delivery → Delivered*) displaying carrier, tracking number, timestamps, and remaining estimated delivery days.
  - *Support Ticket Center*: New inquiry form (category, optional order selector, message, image/file attachment) and threaded conversation view with status updates.
- **Admin Console Surfaces**:
  - *Executive Overview*: Date-filtered KPIs (Today, 7d, 30d, This Month, Custom Range), revenue & order trend charts, order status breakdown, low-stock alerts, best-selling products, and recent transactions.
  - *Catalog, Variations, Inventory & Coupons*: Full CRUD + duplicate + bulk publish/delete + CSV import/export for products, visual gallery sorter, attribute/variation matrix builder, stock adjustment modal with movement ledger, and granular coupon rule builder.
  - *Orders, Shipments & Customers*: Searchable/filterable order table, detail drawer with 9-stage status updater, internal vs. customer-visible notes, shipment carrier/tracking entry, refund/cancellation processor, invoice printer, and customer CRM profile with lifetime spend and account status toggle.
  - *Visual CMS (Posts, Pages, Media & SEO)*: Full Tiptap visual editor with formatting toolbar, table controls, internal catalog/content link picker, SEO meta/OpenGraph preview card, publication scheduler, media library manager, and `robots.txt` / sitemap configuration.
  - *Support Inbox, Analytics, Notifications, Roles & Settings*: Unified ticket response desk, interactive analytics charts with CSV/PDF export, notification center, RBAC role-permission matrix editor, audit log viewer, multi-gateway payment configuration, WhatsApp Cloud API settings, and general store settings.

### Visual Identity & Theme

- **Three Distinct, Cohesive Surface Identities**:
  - *Public Storefront*: Bright, vibrant, editorial international retail aesthetic. Follows a disciplined **60-30-10 color system**: 60% crisp alabaster/white canvas (`#FFFFFF` and `#F8FAFC`), 30% cool structural stone surfaces (`#F1F5F9` with crisp `1px` `#E2E8F0` dividers), and 10% high-energy Electric Indigo (`#4F46E5`) primary actions paired with Coral Rose (`#F43F5E`) promotional highlights.
  - *Admin Console*: High-efficiency enterprise SaaS workspace featuring a deep slate navigation rail (`#0F172A`), clean light data viewport (`#F8FAFC`), single-elevation bordered surfaces, compact `40px` table rows, and semantic status indicators pairing icon + label + color (`#16A34A` nominal, `#D97706` warning, `#DC2626` alert).
  - *Customer Portal*: Calm, trustworthy, mobile-first layout prioritizing scannable order milestones, clear delivery estimates, and effortless ticket messaging.
- **Typography & Hierarchy**:
  - *Display & Brand Headings*: `Outfit` (600/700 weights, `text-wrap: balance`) for expressive, contemporary geometric authority on hero banners and section titles.
  - *Body & UI Controls*: `Plus Jakarta Sans` (400/500/600) for crisp legibility across product cards, forms, Tiptap editorial prose, and dense admin navigation.
  - *Financials, SKUs & Telemetry*: `JetBrains Mono` with strict `tabular-nums` alignment for all prices, discounts, stock counts, order IDs, timestamps, and analytics tables.
  - *Restraint Rules*: Clean typographic separators (`·`, `/`) for product and article metadata rather than cluttered badge clusters; single-line button/tab labels; aggregate mobile sticky bars capped under 15% viewport height; zero unsolicited arrival popups.
- **Interactive Feedback & Motion**:
  - Tasteful Framer Motion compositor animations (`transform`, `opacity` settling within `180ms`): smooth cart drawer slide-over, subtle `2px` product card hover lift with quick-action reveal, animated tab indicator transitions, skeleton loaders matching exact card/table geometry, rich empty states with primary recovery CTAs, and non-blocking toast notifications.

---

## 3. Key Product Decisions, Integrations & Security Strategy

- **Decision 1: External Supabase PostgreSQL + Seamless Transactional Fallback**
  - *Chosen Approach*: Configure official Supabase client/Auth/Storage and PostgreSQL pooling via server environment variables (`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `SUPABASE_DB_URL`), backed by an automatic local SQLite relational adapter sharing the identical repository contract when external credentials are not yet populated, plus a complete PostgreSQL migration & RLS script ready for Supabase SQL Editor.
  - *Why*: Respects your preference to own your external Supabase database while guaranteeing 100% live, transactional relational functionality in preview from moment one—with zero mock stubs or hardcoded UI arrays.
- **Decision 2: Frictionless Post-Purchase Account Provisioning & 6-Role RBAC**
  - *Chosen Approach*: Guest checkout collects email and phone; upon confirmed order creation, the backend atomically associates an existing customer or provisions an unactivated customer profile and generates a time-limited cryptographic activation token (delivered via email notification & accessible in dev preview receipt for testing) so the buyer sets their password securely without ever emailing plain-text passwords. Backend middleware validates JWT/session tokens and checks role-permission matrices (*Super Admin*, *Store Manager*, *Product Manager*, *Order Manager*, *Content Manager*, *Customer Support*) on every protected API route, logging admin mutations in `audit_logs`.
  - *Why*: Maximizes checkout conversion while enforcing strict tenant isolation (customers can only query their own orders, invoices, and tickets).
- **Decision 3: Multi-Gateway Payment Adapter & Zero Card Data Storage**
  - *Chosen Approach*: Implement a unified `PaymentGatewayAdapter` interface supporting **Stripe**, **PayPal**, **Razorpay**, **Bank Transfer**, and **Cash on Delivery**. Admins toggle gateways, modes (`test`/`live`), merchant IDs, and instructions in Settings while API secret keys stay strictly in server environment variables (the UI displays server key binding status without ever exposing or accepting raw secret keys in browser forms). Payment confirmations run through verified server webhook/callback endpoints inside database transactions.
  - *Why*: Eliminates PCI-DSS scope and prevents secret leakage while supporting global cards and regional COD/bank workflows.
- **Decision 4: Honest Dual-Channel WhatsApp Architecture**
  - *Chosen Approach*: Clearly separate **Customer Click-to-Chat** (`wa.me` deep links pre-populated with product title, selected variation, SKU, quantity, price, and canonical URL—plus optional WhatsApp order logging) from **Automated Admin Order Alerts** powered by an authentic server-side **Meta WhatsApp Business Cloud API** dispatcher (`POST https://graph.facebook.com/v20.0/{PHONE_NUMBER_ID}/messages` using `WHATSAPP_ACCESS_TOKEN` and `WHATSAPP_PHONE_NUMBER_ID`). Every automated dispatch records its actual HTTP delivery status (`sent`, `queued_missing_credentials`, or `failed`) in the notification log—never faking automated delivery with a browser link.
  - *Why*: Fulfills the exact operational distinction between manual buyer chat and server-to-server Cloud API automation.

---

## 4. Technical Architecture, Database Schema, API Plan & Milestones

### System Architecture & Module Diagram

```
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│                                  CLIENT PRESENTATION LAYER                               │
│                                                                                          │
│  ┌─────────────────────────┐  ┌─────────────────────────┐  ┌──────────────────────────┐  │
│  │    Public Storefront    │  │     Customer Portal     │  │   Admin & CMS Console    │  │
│  │ • Hero, Ticker & Promos │  │ • Token Account Setup   │  │ • KPI & Revenue Charts   │  │
│  │ • Faceted Catalog & PDP │  │ • Order History & PDF   │  │ • Products, Vars & CSV   │  │
│  │ • Slide Cart & Checkout │  │ • 7-Step Visual Tracker │  │ • Inventory & Coupons    │  │
│  │ • WhatsApp Inquiry/Buy  │  │ • Support Ticket Thread │  │ • 9-Stage Order Desk     │  │
│  │ • Blog, Pages & JSON-LD │  │ • Notification Feed     │  │ • Tiptap Visual CMS/SEO  │  │
│  └────────────┬────────────┘  └────────────┬────────────┘  └─────────────┬────────────┘  │
└───────────────┼────────────────────────────┼─────────────────────────────┼───────────────┘
                │                            │                             │
                └────────────────────────────┼─────────────────────────────┘
                                             ▼ (HTTPS REST + Bearer Token)
┌──────────────────────────────────────────────────────────────────────────────────────────┐
│                           NODE.JS / EXPRESS BACKEND API LAYER                            │
│                                                                                          │
│  ┌────────────────────────────────────────────────────────────────────────────────────┐  │
│  │ Security Pipeline: Rate Limiter ─▶ Input Validator ─▶ Auth Guard ─▶ RBAC Enforcer  │  │
│  └─────────────────────────────────────────┬──────────────────────────────────────────┘  │
│                                            ▼                                             │
│  ┌──────────────────┐ ┌──────────────────┐ ┌──────────────────┐ ┌─────────────────────┐  │
│  │ Catalog & Stock  │ │ Checkout, Orders │ │ Tiptap CMS, SEO  │ │ CRM, Support, Roles │  │
│  │ • Products/Vars  │ │ • ACID Checkout  │ │ • Posts & Pages  │ │ • Customer Profiles │  │
│  │ • Stock Ledger   │ │ • Coupons & Tax  │ │ • Media Library  │ │ • Ticket Messaging  │  │
│  │ • CSV Bulk I/O   │ │ • Shipments/Logs │ │ • Sitemap/Robots │ │ • Analytics & Audit │  │
│  └────────┬─────────┘ └────────┬─────────┘ └────────┬─────────┘ └──────────┬──────────┘  │
│           │                    │                    │                      │             │
│           └────────────────────┴─────────┬──────────┴──────────────────────┘             │
│                                          ▼                                               │
│  ┌────────────────────────────────────────────────────────────────────────────────────┐  │
│  │                EXTERNAL INTEGRATIONS & TRANSACTIONAL REPOSITORY                    │  │
│  ├───────────────────────────┬────────────────────────────┬───────────────────────────┤  │
│  │ Supabase PostgreSQL + RLS │ Multi-Gateway Adapter      │ Messaging Dispatchers     │  │
│  │ • Supabase Auth & Storage │ • Stripe / PayPal / Rzp    │ • WhatsApp Cloud API      │  │
│  │ • Auto SQL Fallback Ready │ • Bank Transfer & COD      │ • Email & In-App Alerts   │  │
│  └───────────────────────────┴────────────────────────────┴───────────────────────────┘  │
└──────────────────────────────────────────────────────────────────────────────────────────┘
```

### Complete Relational Database Schema (31 Normalized Tables)

All tables enforce primary keys, foreign key cascades/restrictions, performance indexes on slugs/SKUs/foreign keys/statuses, `is_demo` separation flags where applicable, and Supabase Row Level Security (RLS) policies:

1. **Identity, RBAC & Security (5 Tables)**
   - `users`: `id (UUID PK)`, `email (UNIQUE)`, `password_hash`, `phone`, `role_id (FK -> roles)`, `status (active|pending_activation|suspended)`, `activation_token_hash`, `activation_expires_at`, `last_login_at`, `is_demo`, `created_at`.
   - `user_profiles`: `id (PK)`, `user_id (UNIQUE FK -> users)`, `full_name`, `avatar_url`, `default_billing_address (JSONB)`, `default_shipping_address (JSONB)`, `internal_notes`, `total_spent`, `orders_count`, `updated_at`.
   - `roles`: `id (PK)`, `slug (UNIQUE: super_admin, store_manager, product_manager, order_manager, content_manager, customer_support, customer)`, `name`, `description`, `is_system`.
   - `permissions`: `id (PK)`, `role_id (FK -> roles)`, `module (catalog|inventory|orders|coupons|customers|cms|analytics|support|settings|roles)`, `can_view`, `can_create`, `can_edit`, `can_delete`.
   - `audit_logs`: `id (PK)`, `actor_user_id (FK -> users)`, `action`, `entity_type`, `entity_id`, `before_state (JSONB)`, `after_state (JSONB)`, `ip_address`, `created_at`.
2. **Catalog & Inventory Engine (8 Tables + Junctions)**
   - `product_categories`: `id (PK)`, `parent_id (Self FK)`, `name`, `slug (UNIQUE)`, `description`, `image_url`, `seo_title`, `meta_description`, `sort_order`, `is_active`.
   - `product_tags`: `id (PK)`, `name`, `slug (UNIQUE)`.
   - `product_attributes`: `id (PK)`, `name` (e.g., Size, Color, Finish), `slug`, `values_json (JSONB)`.
   - `products`: `id (PK)`, `title`, `slug (UNIQUE)`, `sku (UNIQUE)`, `short_description`, `description`, `product_type (simple|variable)`, `regular_price`, `sale_price`, `cost_price`, `category_id (FK -> product_categories)`, `tags_json`, `specifications_json`, `shipping_weight`, `shipping_dimensions`, `is_featured`, `is_trending`, `is_new_arrival`, `is_best_seller`, `visibility (published|draft|scheduled)`, `publish_at`, `related_product_ids`, `upsell_product_ids`, `cross_sell_product_ids`, `seo_title`, `meta_description`, `canonical_url`, `og_image_url`, `rating_avg`, `review_count`, `is_demo`, `created_at`, `updated_at` (plus `product_reviews` support for verified ratings).
   - `product_variations`: `id (PK)`, `product_id (FK -> products)`, `sku (UNIQUE)`, `attributes_json` (e.g., `{"Color":"Midnight","Size":"L"}`), `regular_price`, `sale_price`, `stock_quantity`, `image_url`, `is_active`.
   - `product_images`: `id (PK)`, `product_id (FK -> products)`, `url`, `alt_text`, `is_featured`, `sort_order`.
   - `inventory`: `id (PK)`, `product_id (FK -> products)`, `variation_id (Nullable FK -> product_variations)`, `sku`, `stock_quantity`, `reserved_quantity`, `low_stock_threshold`, `allow_backorders`, `updated_at`.
   - `inventory_transactions`: `id (PK)`, `inventory_id (FK -> inventory)`, `order_id (Nullable FK -> orders)`, `actor_user_id (Nullable FK -> users)`, `change_amount`, `previous_quantity`, `new_quantity`, `reason (order_placed|order_cancelled|order_refunded|manual_adjustment|csv_import|initial_stock)`, `notes`, `created_at`.
3. **Orders, Payments, Coupons & Fulfillment (9 Tables)**
   - `coupons`: `id (PK)`, `code (UNIQUE)`, `description`, `discount_type (fixed|percentage|free_shipping)`, `discount_value`, `min_purchase_amount`, `max_discount_amount`, `starts_at`, `expires_at`, `usage_limit`, `per_customer_limit`, `used_count`, `applicable_product_ids`, `applicable_category_ids`, `is_active`, `created_at`.
   - `coupon_usage`: `id (PK)`, `coupon_id (FK -> coupons)`, `order_id (FK -> orders)`, `user_id (Nullable FK -> users)`, `customer_email`, `discount_applied`, `used_at`.
   - `shipping_methods`: `id (PK)`, `name`, `code`, `description`, `base_fee`, `free_shipping_threshold`, `estimated_days_min`, `estimated_days_max`, `is_active`.
   - `orders`: `id (PK)`, `order_number (UNIQUE, e.g., VM-20261031-4821)`, `user_id (Nullable FK -> users)`, `customer_email`, `customer_phone`, `customer_name`, `status (pending_payment|confirmed|processing|packed|shipped|out_for_delivery|delivered|cancelled|refunded)`, `payment_status (pending|paid|failed|refunded)`, `payment_method`, `subtotal`, `discount_total`, `coupon_code`, `shipping_method_id (FK -> shipping_methods)`, `shipping_fee`, `tax_amount`, `grand_total`, `currency`, `billing_address (JSONB)`, `shipping_address (JSONB)`, `customer_notes`, `internal_notes`, `source (web|whatsapp)`, `is_demo`, `created_at`, `updated_at`.
   - `order_items`: `id (PK)`, `order_id (FK -> orders)`, `product_id (FK -> products)`, `variation_id (Nullable FK -> product_variations)`, `product_title`, `variation_label`, `sku`, `unit_price`, `quantity`, `line_total`, `image_url`.
   - `order_status_history`: `id (PK)`, `order_id (FK -> orders)`, `status`, `note`, `is_customer_visible`, `changed_by (Nullable FK -> users)`, `created_at`.
   - `payments`: `id (PK)`, `order_id (FK -> orders)`, `gateway_code (stripe|paypal|razorpay|bank_transfer|cod)`, `provider_transaction_id`, `amount`, `currency`, `status (initiated|authorized|captured|failed|refunded)`, `mode (test|live)`, `webhook_verified`, `metadata_json`, `created_at`, `updated_at`.
   - `shipments`: `id (PK)`, `order_id (FK -> orders)`, `shipping_provider`, `tracking_number`, `tracking_url`, `dispatched_at`, `estimated_delivery_date`, `delivered_at`, `status`.
   - `tracking_events`: `id (PK)`, `shipment_id (FK -> shipments)`, `order_id (FK -> orders)`, `status_label`, `location`, `description`, `event_timestamp`, `created_at`.
4. **Built-in Visual CMS, Media & Static Pages (5 Tables)**
   - `post_categories`: `id (PK)`, `name`, `slug (UNIQUE)`, `description`.
   - `post_tags`: `id (PK)`, `name`, `slug (UNIQUE)`.
   - `posts`: `id (PK)`, `title`, `slug (UNIQUE)`, `excerpt`, `content_html`, `content_json`, `featured_image_url`, `featured_image_alt`, `category_id (FK -> post_categories)`, `tags_json`, `author_id (FK -> users)`, `status (draft|published|scheduled)`, `published_at`, `seo_title`, `meta_description`, `canonical_url`, `og_image_url`, `social_meta_json`, `view_count`, `is_demo`, `created_at`, `updated_at`.
   - `pages`: `id (PK)`, `title`, `slug (UNIQUE)`, `content_html`, `featured_image_url`, `template (default|contact|faq|policy)`, `status (draft|published)`, `seo_title`, `meta_description`, `canonical_url`, `og_image_url`, `updated_at`.
   - `media_library`: `id (PK)`, `file_name`, `file_url`, `storage_path`, `mime_type`, `size_bytes`, `alt_text`, `caption`, `uploaded_by (FK -> users)`, `created_at`.
5. **Customer Support, Notifications & Platform Settings (5 Tables)**
   - `customer_tickets`: `id (PK)`, `ticket_number (UNIQUE)`, `user_id (Nullable FK -> users)`, `customer_email`, `customer_name`, `order_id (Nullable FK -> orders)`, `category (order_issue|shipping|returns|product_question|billing|other)`, `subject`, `status (open|in_progress|awaiting_customer|resolved|closed)`, `priority (low|normal|high|urgent)`, `created_at`, `updated_at`.
   - `ticket_messages`: `id (PK)`, `ticket_id (FK -> customer_tickets)`, `sender_user_id (Nullable FK -> users)`, `sender_role (customer|admin)`, `message`, `attachments_json`, `created_at`.
   - `notifications`: `id (PK)`, `recipient_user_id (Nullable FK -> users)`, `audience (admin|customer)`, `type (new_order|customer_registered|low_stock|new_ticket|payment_confirmed|payment_failed|refund_requested|order_status_changed|shipment_dispatched|ticket_reply)`, `title`, `body`, `link_url`, `channels_dispatched (JSONB: in_app, email, whatsapp_api)`, `is_read`, `created_at`.
   - `store_settings`: `id (PK)`, `store_name`, `tagline`, `logo_url`, `favicon_url`, `business_email`, `contact_phone`, `whatsapp_number`, `whatsapp_cloud_enabled`, `store_address`, `currency_code`, `currency_symbol`, `timezone`, `tax_rate_percent`, `tax_included_in_prices`, `announcement_bar_items (JSONB)`, `social_links (JSONB)`, `email_templates (JSONB)`, `robots_txt`, `organization_schema_json`, `updated_at`.
   - `payment_gateway_settings`: `id (PK)`, `gateway_code (UNIQUE: stripe|paypal|razorpay|bank_transfer|cod)`, `display_name`, `description`, `is_enabled`, `mode (test|live)`, `merchant_id`, `public_key`, `env_secret_key_name`, `instructions`, `supported_currencies`, `sort_order`, `updated_at`.

### REST API Endpoint Plan

- **Auth & Account Activation (`/api/auth/*`)**: `POST /register`, `POST /login`, `POST /logout`, `GET /me`, `POST /activate-account` (verifies post-checkout token & sets password), `POST /forgot-password`, `POST /reset-password`.
- **Public Storefront & SEO (`/api/store/*` & Root SEO)**: `GET /bootstrap` (store settings, categories, shipping methods, active payment gateways), `GET /products` (search, category, price range, availability, tags, sort, pagination), `GET /products/:slug`, `POST /products/:id/reviews`, `POST /coupons/validate`, `GET /posts`, `GET /posts/:slug`, `GET /pages/:slug`, `GET /sitemap.xml`, `GET /robots.txt`.
- **Checkout, Payments & Webhooks (`/api/checkout/*`, `/api/webhooks/*`)**: `POST /checkout/place-order` (ACID transaction: validates stock & coupon, creates order & items, deducts stock + writes `inventory_transactions`, provisions/links customer account + activation link, initiates payment session, triggers email/in-app/WhatsApp Cloud API admin notifications), `POST /webhooks/payment/:gateway` (server signature check + payment capture + timeline update), `GET /orders/track/:orderNumber`.
- **Customer Portal (`/api/customer/*` — Authenticated Customer Scope)**: `GET /overview`, `GET /orders`, `GET /orders/:orderNumber`, `GET /orders/:orderNumber/invoice`, `GET /tickets`, `POST /tickets`, `GET /tickets/:id`, `POST /tickets/:id/messages`, `PUT /profile`, `GET /notifications`, `PATCH /notifications/:id/read`.
- **Admin Console (`/api/admin/*` — RBAC Permission Guarded)**:
  - *Overview & Analytics*: `GET /dashboard` (date range filters), `GET /analytics/reports` (revenue, AOV, conversion, category/product leaders, coupons, new vs. returning customers, payment split, refunds, inventory valuation), `GET /analytics/export.csv`.
  - *Catalog & Inventory*: `GET|POST /products`, `PUT|DELETE /products/:id`, `POST /products/:id/duplicate`, `POST /products/bulk`, `GET /products/export.csv`, `POST /products/import-csv`, `GET|POST|PUT|DELETE /categories`, `GET|POST|DELETE /tags`, `GET|POST|PUT /attributes`, `GET /inventory`, `POST /inventory/adjust`, `GET /inventory/transactions`.
  - *Coupons, Orders & Customers*: `GET|POST|PUT|DELETE /coupons`, `GET /orders`, `GET /orders/:id`, `PATCH /orders/:id/status` (handles automatic stock restoration on eligible cancel/refund), `POST /orders/:id/notes`, `POST /orders/:id/shipment`, `POST /orders/:id/refund`, `GET /customers`, `GET /customers/:id`, `PATCH /customers/:id`.
  - *CMS, Media, Support, Settings & RBAC*: `GET|POST|PUT|DELETE /posts`, `POST /posts/:id/duplicate`, `GET|POST|PUT|DELETE /pages`, `GET|POST|DELETE /media`, `GET /tickets`, `PATCH /tickets/:id`, `POST /tickets/:id/reply`, `GET|PUT /settings/store`, `GET|PUT /settings/payment-gateways`, `GET|PUT /roles`, `GET /audit-logs`, `POST /demo-data/purge`.

### Interactive Component & State Mapping

- **Catalog Filtering & PDP Swatches**: Changing category, price range, sort order, or search query triggers debounced server queries with URL-synced state and geometry-matched skeleton loaders; selecting size/color variation swatches updates displayed SKU, price, gallery highlight, and exact variation stock availability immediately.
- **Cart & Transactional Checkout**: Cart state persists across sessions and re-validates live prices, stock quantities, and coupon constraints server-side before order submission; insufficient stock returns item-specific inline error banners preventing overselling.
- **Tiptap Rich CMS Editor**: Supports live WYSIWYG formatting, table insertion/resizing, image upload/library insertion with captions and alt text, YouTube/video embed, internal search modal linking directly to live products/posts/pages with target and `rel="nofollow sponsored"` toggles, raw HTML source view, live storefront preview modal, and SEO snippet/JSON-LD preview.
- **Live Cross-Portal Synchronization**: Updating an order status or entering carrier tracking in the Admin Order Desk atomically appends to `order_status_history` / `tracking_events`, dispatches a customer notification, and immediately updates the Customer Portal's 7-step visual tracking bar.

### Development Milestones (Connected Core Delivery Strategy)

- **Milestone 1 — Relational Foundation, Auth & RBAC (Phases 1 & 8 Core)**: Complete 31-table Supabase PostgreSQL migration + RLS script and live transactional SQL repository, 6-role RBAC permission middleware, audit logging, media upload storage handler, and clearly flagged initial `is_demo` catalog/blog/page dataset.
- **Milestone 2 — Public Flagship Storefront & Checkout (Phase 2)**: Storefront layout, announcement ticker, dynamic homepage sections, faceted product listing, variation-aware PDP with reviews and WhatsApp click-to-chat inquiry/order builder, slide-over cart, coupon application, and ACID guest/registered checkout with post-purchase account activation link issuance.
- **Milestone 3 — Admin Console: Catalog, Inventory, Orders & Payments (Phases 3 & 4)**: Executive dashboard with date filters, product/variation CRUD, bulk actions & CSV import/export, stock adjustment ledger, coupon manager, 9-stage order fulfillment & shipment tracking manager, multi-gateway payment settings + webhook verification, printable invoices, and customer CRM.
- **Milestone 4 — WordPress-Grade Visual CMS, Pages & SEO Engine (Phase 5)**: Tiptap visual post editor with rich blocks, internal content/product linker, HTML source & preview modes, post/category/tag/media management, dynamic custom pages, Schema.org JSON-LD injection, XML sitemap, and `robots.txt` endpoint.
- **Milestone 5 — Customer Portal, Support Desk, WhatsApp Cloud API & Analytics (Phases 6, 7 & 8)**: Customer account activation & portal, visual 7-milestone order tracker with remaining delivery day estimates, threaded support ticket system with file attachments, Meta WhatsApp Business Cloud API admin order dispatcher, email/in-app notification center, interactive analytics suite with CSV/PDF export, and end-to-end build verification.
