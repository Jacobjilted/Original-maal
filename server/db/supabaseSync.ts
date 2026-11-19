import pg from 'pg';
import { db } from './database.ts';

const { Pool } = pg;

// Topological parent-first table order so foreign keys always resolve cleanly
export const ORDERED_TABLES = [
  'roles',
  'permissions',
  'users',
  'user_profiles',
  'product_categories',
  'product_tags',
  'product_attributes',
  'products',
  'product_variations',
  'product_images',
  'product_reviews',
  'inventory',
  'shipping_methods',
  'coupons',
  'orders',
  'order_items',
  'order_status_history',
  'inventory_transactions',
  'coupon_usage',
  'payments',
  'shipments',
  'tracking_events',
  'post_categories',
  'post_tags',
  'posts',
  'pages',
  'media_library',
  'media_blobs',
  'customer_tickets',
  'ticket_messages',
  'notifications',
  'store_settings',
  'payment_gateway_settings',
  'audit_logs',
  'newsletter_subscribers',
] as const;

type DomainTable = (typeof ORDERED_TABLES)[number];

const rawDbUrl = (process.env.SUPABASE_DB_URL || process.env.DATABASE_URL || '').trim();
const hasValidPgUrl =
  (rawDbUrl.startsWith('postgres://') || rawDbUrl.startsWith('postgresql://')) &&
  !rawDbUrl.includes('MY_');

export const pgPool: pg.Pool | null = hasValidPgUrl
  ? new Pool({
      connectionString: rawDbUrl,
      ssl: { rejectUnauthorized: false },
      max: 6,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 10_000,
    })
  : null;

const POSTGRES_SCHEMA_DDL = `
  CREATE TABLE IF NOT EXISTS public.roles (
    id TEXT PRIMARY KEY,
    slug TEXT NOT NULL UNIQUE,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    is_system INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.permissions (
    id TEXT PRIMARY KEY,
    role_id TEXT NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
    module TEXT NOT NULL,
    can_view INTEGER NOT NULL DEFAULT 0,
    can_create INTEGER NOT NULL DEFAULT 0,
    can_edit INTEGER NOT NULL DEFAULT 0,
    can_delete INTEGER NOT NULL DEFAULT 0,
    UNIQUE(role_id, module)
  );

  CREATE TABLE IF NOT EXISTS public.users (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT,
    phone TEXT NOT NULL DEFAULT '',
    role_id TEXT NOT NULL REFERENCES public.roles(id),
    status TEXT NOT NULL DEFAULT 'active',
    activation_token_hash TEXT,
    activation_expires_at TEXT,
    reset_token_hash TEXT,
    reset_expires_at TEXT,
    last_login_at TEXT,
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.user_profiles (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL UNIQUE REFERENCES public.users(id) ON DELETE CASCADE,
    full_name TEXT NOT NULL DEFAULT '',
    avatar_url TEXT NOT NULL DEFAULT '',
    default_billing_address TEXT NOT NULL DEFAULT '{}',
    default_shipping_address TEXT NOT NULL DEFAULT '{}',
    internal_notes TEXT NOT NULL DEFAULT '',
    total_spent DOUBLE PRECISION NOT NULL DEFAULT 0,
    orders_count INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.product_categories (
    id TEXT PRIMARY KEY,
    parent_id TEXT REFERENCES public.product_categories(id) ON DELETE SET NULL,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    image_url TEXT NOT NULL DEFAULT '',
    seo_title TEXT NOT NULL DEFAULT '',
    meta_description TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_active INTEGER NOT NULL DEFAULT 1,
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.product_tags (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.product_attributes (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    values_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.products (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    sku TEXT NOT NULL UNIQUE,
    short_description TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    product_type TEXT NOT NULL DEFAULT 'simple',
    regular_price DOUBLE PRECISION NOT NULL DEFAULT 0,
    sale_price DOUBLE PRECISION,
    category_id TEXT REFERENCES public.product_categories(id) ON DELETE SET NULL,
    tags_json TEXT NOT NULL DEFAULT '[]',
    attributes_json TEXT NOT NULL DEFAULT '[]',
    specifications_json TEXT NOT NULL DEFAULT '[]',
    shipping_info TEXT NOT NULL DEFAULT 'Ships within 24 hours. Insured tracked delivery.',
    shipping_weight_kg DOUBLE PRECISION NOT NULL DEFAULT 0.5,
    is_featured INTEGER NOT NULL DEFAULT 0,
    is_best_seller INTEGER NOT NULL DEFAULT 0,
    is_new_arrival INTEGER NOT NULL DEFAULT 0,
    is_trending INTEGER NOT NULL DEFAULT 0,
    visibility TEXT NOT NULL DEFAULT 'published',
    publish_at TEXT,
    related_product_ids TEXT NOT NULL DEFAULT '[]',
    upsell_product_ids TEXT NOT NULL DEFAULT '[]',
    cross_sell_product_ids TEXT NOT NULL DEFAULT '[]',
    seo_title TEXT NOT NULL DEFAULT '',
    meta_description TEXT NOT NULL DEFAULT '',
    canonical_url TEXT NOT NULL DEFAULT '',
    og_image_url TEXT NOT NULL DEFAULT '',
    rating_avg DOUBLE PRECISION NOT NULL DEFAULT 0,
    review_count INTEGER NOT NULL DEFAULT 0,
    sold_count INTEGER NOT NULL DEFAULT 0,
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS'),
    updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.product_variations (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    sku TEXT NOT NULL UNIQUE,
    attributes_json TEXT NOT NULL DEFAULT '{}',
    regular_price DOUBLE PRECISION NOT NULL DEFAULT 0,
    sale_price DOUBLE PRECISION,
    stock_quantity INTEGER NOT NULL DEFAULT 0,
    image_url TEXT NOT NULL DEFAULT '',
    is_active INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.product_images (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    url TEXT NOT NULL,
    alt_text TEXT NOT NULL DEFAULT '',
    is_featured INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0
  );

  CREATE TABLE IF NOT EXISTS public.product_reviews (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
    reviewer_name TEXT NOT NULL,
    rating INTEGER NOT NULL,
    title TEXT NOT NULL DEFAULT '',
    comment TEXT NOT NULL,
    is_verified INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.inventory (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    variation_id TEXT REFERENCES public.product_variations(id) ON DELETE CASCADE,
    sku TEXT NOT NULL UNIQUE,
    stock_quantity INTEGER NOT NULL DEFAULT 0,
    reserved_quantity INTEGER NOT NULL DEFAULT 0,
    low_stock_threshold INTEGER NOT NULL DEFAULT 5,
    updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.shipping_methods (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    code TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    base_fee DOUBLE PRECISION NOT NULL DEFAULT 0,
    free_shipping_threshold DOUBLE PRECISION,
    estimated_days_min INTEGER NOT NULL DEFAULT 2,
    estimated_days_max INTEGER NOT NULL DEFAULT 5,
    is_active INTEGER NOT NULL DEFAULT 1
  );

  CREATE TABLE IF NOT EXISTS public.coupons (
    id TEXT PRIMARY KEY,
    code TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT '',
    discount_type TEXT NOT NULL DEFAULT 'percentage',
    discount_value DOUBLE PRECISION NOT NULL DEFAULT 0,
    min_purchase_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
    max_discount_amount DOUBLE PRECISION,
    starts_at TEXT,
    expires_at TEXT,
    usage_limit INTEGER,
    per_customer_limit INTEGER DEFAULT 1,
    used_count INTEGER NOT NULL DEFAULT 0,
    applicable_product_ids TEXT NOT NULL DEFAULT '[]',
    applicable_category_ids TEXT NOT NULL DEFAULT '[]',
    is_active INTEGER NOT NULL DEFAULT 1,
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.orders (
    id TEXT PRIMARY KEY,
    order_number TEXT NOT NULL UNIQUE,
    user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
    customer_email TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending_payment',
    payment_status TEXT NOT NULL DEFAULT 'pending',
    payment_method TEXT NOT NULL,
    subtotal DOUBLE PRECISION NOT NULL DEFAULT 0,
    discount_total DOUBLE PRECISION NOT NULL DEFAULT 0,
    coupon_code TEXT,
    shipping_method_id TEXT REFERENCES public.shipping_methods(id) ON DELETE SET NULL,
    shipping_method_name TEXT NOT NULL DEFAULT '',
    shipping_fee DOUBLE PRECISION NOT NULL DEFAULT 0,
    tax_amount DOUBLE PRECISION NOT NULL DEFAULT 0,
    grand_total DOUBLE PRECISION NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'USD',
    billing_address TEXT NOT NULL DEFAULT '{}',
    shipping_address TEXT NOT NULL DEFAULT '{}',
    customer_notes TEXT NOT NULL DEFAULT '',
    internal_notes TEXT NOT NULL DEFAULT '',
    source TEXT NOT NULL DEFAULT 'web',
    stock_restored INTEGER NOT NULL DEFAULT 0,
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS'),
    updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.order_items (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    product_id TEXT REFERENCES public.products(id) ON DELETE SET NULL,
    variation_id TEXT REFERENCES public.product_variations(id) ON DELETE SET NULL,
    product_title TEXT NOT NULL,
    variation_label TEXT NOT NULL DEFAULT '',
    sku TEXT NOT NULL,
    unit_price DOUBLE PRECISION NOT NULL,
    quantity INTEGER NOT NULL,
    line_total DOUBLE PRECISION NOT NULL,
    image_url TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS public.order_status_history (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    status TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    is_customer_visible INTEGER NOT NULL DEFAULT 1,
    changed_by TEXT REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.inventory_transactions (
    id TEXT PRIMARY KEY,
    inventory_id TEXT NOT NULL REFERENCES public.inventory(id) ON DELETE CASCADE,
    order_id TEXT REFERENCES public.orders(id) ON DELETE SET NULL,
    actor_user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
    change_amount INTEGER NOT NULL,
    previous_quantity INTEGER NOT NULL,
    new_quantity INTEGER NOT NULL,
    reason TEXT NOT NULL,
    notes TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.coupon_usage (
    id TEXT PRIMARY KEY,
    coupon_id TEXT NOT NULL REFERENCES public.coupons(id) ON DELETE CASCADE,
    order_id TEXT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
    customer_email TEXT NOT NULL,
    discount_applied DOUBLE PRECISION NOT NULL,
    used_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.payments (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    gateway_code TEXT NOT NULL,
    provider_transaction_id TEXT NOT NULL DEFAULT '',
    amount DOUBLE PRECISION NOT NULL,
    currency TEXT NOT NULL DEFAULT 'USD',
    status TEXT NOT NULL DEFAULT 'initiated',
    mode TEXT NOT NULL DEFAULT 'test',
    webhook_verified INTEGER NOT NULL DEFAULT 0,
    metadata_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS'),
    updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.shipments (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL UNIQUE REFERENCES public.orders(id) ON DELETE CASCADE,
    shipping_provider TEXT NOT NULL DEFAULT '',
    tracking_number TEXT NOT NULL DEFAULT '',
    tracking_url TEXT NOT NULL DEFAULT '',
    dispatched_at TEXT,
    estimated_delivery_date TEXT,
    delivered_at TEXT,
    status TEXT NOT NULL DEFAULT 'preparing',
    updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.tracking_events (
    id TEXT PRIMARY KEY,
    shipment_id TEXT NOT NULL REFERENCES public.shipments(id) ON DELETE CASCADE,
    order_id TEXT NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    status_label TEXT NOT NULL,
    location TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '',
    event_timestamp TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS'),
    created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.post_categories (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    description TEXT NOT NULL DEFAULT ''
  );

  CREATE TABLE IF NOT EXISTS public.post_tags (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE
  );

  CREATE TABLE IF NOT EXISTS public.posts (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    excerpt TEXT NOT NULL DEFAULT '',
    content_html TEXT NOT NULL DEFAULT '',
    featured_image_url TEXT NOT NULL DEFAULT '',
    featured_image_alt TEXT NOT NULL DEFAULT '',
    category_id TEXT REFERENCES public.post_categories(id) ON DELETE SET NULL,
    tags_json TEXT NOT NULL DEFAULT '[]',
    author_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
    author_name TEXT NOT NULL DEFAULT 'Original Maal Editorial',
    status TEXT NOT NULL DEFAULT 'draft',
    published_at TEXT,
    seo_title TEXT NOT NULL DEFAULT '',
    meta_description TEXT NOT NULL DEFAULT '',
    canonical_url TEXT NOT NULL DEFAULT '',
    og_image_url TEXT NOT NULL DEFAULT '',
    social_meta_json TEXT NOT NULL DEFAULT '{}',
    view_count INTEGER NOT NULL DEFAULT 0,
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS'),
    updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.pages (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,
    content_html TEXT NOT NULL DEFAULT '',
    featured_image_url TEXT NOT NULL DEFAULT '',
    template TEXT NOT NULL DEFAULT 'default',
    status TEXT NOT NULL DEFAULT 'published',
    seo_title TEXT NOT NULL DEFAULT '',
    meta_description TEXT NOT NULL DEFAULT '',
    canonical_url TEXT NOT NULL DEFAULT '',
    og_image_url TEXT NOT NULL DEFAULT '',
    is_demo INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.media_library (
    id TEXT PRIMARY KEY,
    file_name TEXT NOT NULL,
    file_url TEXT NOT NULL,
    storage_path TEXT NOT NULL DEFAULT '',
    mime_type TEXT NOT NULL DEFAULT 'image/jpeg',
    size_bytes INTEGER NOT NULL DEFAULT 0,
    alt_text TEXT NOT NULL DEFAULT '',
    caption TEXT NOT NULL DEFAULT '',
    uploaded_by TEXT REFERENCES public.users(id) ON DELETE SET NULL,
    created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.media_blobs (
    id TEXT PRIMARY KEY,
    file_name TEXT NOT NULL UNIQUE,
    mime_type TEXT NOT NULL DEFAULT 'image/jpeg',
    data_base64 TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.customer_tickets (
    id TEXT PRIMARY KEY,
    ticket_number TEXT NOT NULL UNIQUE,
    user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
    customer_email TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    order_id TEXT REFERENCES public.orders(id) ON DELETE SET NULL,
    order_number TEXT NOT NULL DEFAULT '',
    category TEXT NOT NULL DEFAULT 'order_issue',
    subject TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    priority TEXT NOT NULL DEFAULT 'normal',
    created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS'),
    updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.ticket_messages (
    id TEXT PRIMARY KEY,
    ticket_id TEXT NOT NULL REFERENCES public.customer_tickets(id) ON DELETE CASCADE,
    sender_user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
    sender_role TEXT NOT NULL,
    sender_name TEXT NOT NULL DEFAULT '',
    message TEXT NOT NULL,
    attachments_json TEXT NOT NULL DEFAULT '[]',
    created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.notifications (
    id TEXT PRIMARY KEY,
    recipient_user_id TEXT REFERENCES public.users(id) ON DELETE CASCADE,
    audience TEXT NOT NULL,
    type TEXT NOT NULL,
    title TEXT NOT NULL,
    body TEXT NOT NULL,
    link_url TEXT NOT NULL DEFAULT '',
    channels_dispatched TEXT NOT NULL DEFAULT '{}',
    is_read INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.store_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    store_name TEXT NOT NULL DEFAULT 'Original Maal',
    tagline TEXT NOT NULL DEFAULT 'Curated Modern Tech, Architectural Home & Everyday Essentials',
    logo_url TEXT NOT NULL DEFAULT '',
    favicon_url TEXT NOT NULL DEFAULT '',
    business_email TEXT NOT NULL DEFAULT 'concierge@originalmaal.com',
    contact_phone TEXT NOT NULL DEFAULT '+92 315 5768121',
    whatsapp_number TEXT NOT NULL DEFAULT '923155768121',
    whatsapp_cloud_enabled INTEGER NOT NULL DEFAULT 0,
    store_address TEXT NOT NULL DEFAULT '548 Market Street, Suite 41200, San Francisco, CA 94104',
    currency_code TEXT NOT NULL DEFAULT 'USD',
    currency_symbol TEXT NOT NULL DEFAULT '$',
    timezone TEXT NOT NULL DEFAULT 'America/Los_Angeles',
    tax_rate_percent DOUBLE PRECISION NOT NULL DEFAULT 8.25,
    announcement_bar_items TEXT NOT NULL DEFAULT '[]',
    social_links TEXT NOT NULL DEFAULT '{}',
    email_templates TEXT NOT NULL DEFAULT '{}',
    robots_txt TEXT NOT NULL DEFAULT '',
    updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.payment_gateway_settings (
    id TEXT PRIMARY KEY,
    gateway_code TEXT NOT NULL UNIQUE,
    display_name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    is_enabled INTEGER NOT NULL DEFAULT 1,
    mode TEXT NOT NULL DEFAULT 'test',
    merchant_id TEXT NOT NULL DEFAULT '',
    public_key TEXT NOT NULL DEFAULT '',
    env_secret_key_name TEXT NOT NULL DEFAULT '',
    instructions TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.audit_logs (
    id TEXT PRIMARY KEY,
    actor_user_id TEXT REFERENCES public.users(id) ON DELETE SET NULL,
    actor_email TEXT NOT NULL DEFAULT '',
    action TEXT NOT NULL,
    entity_type TEXT NOT NULL,
    entity_id TEXT NOT NULL DEFAULT '',
    details_json TEXT NOT NULL DEFAULT '{}',
    ip_address TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE TABLE IF NOT EXISTS public.newsletter_subscribers (
    id TEXT PRIMARY KEY,
    email TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL DEFAULT to_char(now() AT TIME ZONE 'UTC', 'YYYY-MM-DD HH24:MI:SS')
  );

  CREATE INDEX IF NOT EXISTS idx_products_cat ON public.products(category_id);
  CREATE INDEX IF NOT EXISTS idx_products_vis ON public.products(visibility);
  CREATE INDEX IF NOT EXISTS idx_orders_user ON public.orders(user_id);
  CREATE INDEX IF NOT EXISTS idx_orders_email ON public.orders(customer_email);
  CREATE INDEX IF NOT EXISTS idx_orders_status ON public.orders(status);
  CREATE INDEX IF NOT EXISTS idx_posts_status ON public.posts(status);
  CREATE INDEX IF NOT EXISTS idx_tickets_user ON public.customer_tickets(user_id);
  CREATE INDEX IF NOT EXISTS idx_notifications_user ON public.notifications(recipient_user_id, audience);
`;

export function installSqliteSyncTriggers(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS _pg_sync_guard (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      hydrating INTEGER NOT NULL DEFAULT 0
    );
    INSERT OR IGNORE INTO _pg_sync_guard (id, hydrating) VALUES (1, 0);

    CREATE TABLE IF NOT EXISTS _pg_sync_outbox (
      seq INTEGER PRIMARY KEY AUTOINCREMENT,
      table_name TEXT NOT NULL,
      pk TEXT NOT NULL
    );
  `);

  for (const tbl of ORDERED_TABLES) {
    db.exec(`
      CREATE TRIGGER IF NOT EXISTS "_trg_pg_ins_${tbl}"
      AFTER INSERT ON "${tbl}"
      WHEN (SELECT hydrating FROM _pg_sync_guard WHERE id = 1) = 0
      BEGIN
        INSERT INTO _pg_sync_outbox (table_name, pk) VALUES ('${tbl}', CAST(NEW.id AS TEXT));
      END;

      CREATE TRIGGER IF NOT EXISTS "_trg_pg_upd_${tbl}"
      AFTER UPDATE ON "${tbl}"
      WHEN (SELECT hydrating FROM _pg_sync_guard WHERE id = 1) = 0
      BEGIN
        INSERT INTO _pg_sync_outbox (table_name, pk) VALUES ('${tbl}', CAST(NEW.id AS TEXT));
      END;

      CREATE TRIGGER IF NOT EXISTS "_trg_pg_del_${tbl}"
      AFTER DELETE ON "${tbl}"
      WHEN (SELECT hydrating FROM _pg_sync_guard WHERE id = 1) = 0
      BEGIN
        INSERT INTO _pg_sync_outbox (table_name, pk) VALUES ('${tbl}', CAST(OLD.id AS TEXT));
      END;
    `);
  }
}

function getSqliteColumns(table: DomainTable): string[] {
  const cols = db.prepare(`PRAGMA table_info("${table}")`).all() as Array<{ name: string }>;
  return cols.map((c) => c.name);
}

async function initializePostgresSchema(pool: pg.Pool): Promise<void> {
  const rlsStatements = ORDERED_TABLES.map(
    (tbl) => `ALTER TABLE public."${tbl}" ENABLE ROW LEVEL SECURITY;`
  ).join('\n');
  await pool.query(`${POSTGRES_SCHEMA_DDL}\n${rlsStatements}`);
}

async function upsertRowsBatchToPostgres(
  client: pg.PoolClient,
  table: DomainTable,
  rows: Array<Record<string, unknown>>
): Promise<void> {
  if (rows.length === 0) return;
  const cols = Object.keys(rows[0]);
  if (cols.length === 0) return;

  const quotedCols = cols.map((c) => `"${c}"`).join(', ');
  const batchSize = 200;

  for (let offset = 0; offset < rows.length; offset += batchSize) {
    const chunk = rows.slice(offset, offset + batchSize);
    const values: unknown[] = [];
    const rowValueGroups: string[] = [];

    for (const row of chunk) {
      const groupPlaceholders: string[] = [];
      for (const c of cols) {
        values.push(row[c]);
        groupPlaceholders.push(`$${values.length}`);
      }
      rowValueGroups.push(`(${groupPlaceholders.join(', ')})`);
    }

    if (table === 'permissions') {
      const updateAssign = cols
        .filter((c) => c !== 'role_id' && c !== 'module')
        .map((c) => `"${c}" = EXCLUDED."${c}"`)
        .join(', ');
      await client.query(
        `INSERT INTO public."permissions" (${quotedCols}) VALUES ${rowValueGroups.join(', ')}
         ON CONFLICT ("role_id", "module") DO UPDATE SET ${updateAssign}`,
        values
      );
    } else {
      const updateAssign = cols
        .filter((c) => c !== 'id')
        .map((c) => `"${c}" = EXCLUDED."${c}"`)
        .join(', ');
      await client.query(
        `INSERT INTO public."${table}" (${quotedCols}) VALUES ${rowValueGroups.join(', ')}
         ON CONFLICT ("id") DO UPDATE SET ${updateAssign}`,
        values
      );
    }
  }
}

async function fullPushSqliteToPostgres(pool: pg.Pool): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    for (const tbl of ORDERED_TABLES) {
      const rows = db.prepare(`SELECT * FROM "${tbl}"`).all() as Array<Record<string, unknown>>;
      if (rows.length === 0) continue;
      if (tbl === 'product_categories') {
        const roots = rows.filter((r) => !r.parent_id);
        const children = rows.filter((r) => Boolean(r.parent_id));
        await upsertRowsBatchToPostgres(client, tbl, roots);
        await upsertRowsBatchToPostgres(client, tbl, children);
      } else {
        await upsertRowsBatchToPostgres(client, tbl, rows);
      }
    }
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

async function hydrateSqliteFromPostgres(pool: pg.Pool): Promise<void> {
  const tableData = new Map<DomainTable, Array<Record<string, unknown>>>();

  // Fetch in parallel batches of 6 matching pool capacity
  for (let i = 0; i < ORDERED_TABLES.length; i += 6) {
    const slice = ORDERED_TABLES.slice(i, i + 6);
    const results = await Promise.all(
      slice.map(async (tbl) => {
        const res = await pool.query(`SELECT * FROM public."${tbl}"`);
        let rows = res.rows as Array<Record<string, unknown>>;
        if (tbl === 'product_categories') {
          rows = [...rows].sort((a, b) => (a.parent_id ? 1 : 0) - (b.parent_id ? 1 : 0));
        }
        return [tbl, rows] as const;
      })
    );
    for (const [tbl, rows] of results) {
      tableData.set(tbl, rows);
    }
  }

  db.pragma('foreign_keys = OFF');
  try {
    const tx = db.transaction(() => {
      db.prepare(`UPDATE _pg_sync_guard SET hydrating = 1 WHERE id = 1`).run();
      for (const tbl of [...ORDERED_TABLES].reverse()) {
        db.prepare(`DELETE FROM "${tbl}"`).run();
      }

      for (const tbl of ORDERED_TABLES) {
        const rows = tableData.get(tbl) || [];
        if (rows.length === 0) continue;
        const cols = getSqliteColumns(tbl);
        const colList = cols.map((c) => `"${c}"`).join(', ');
        const qMarks = cols.map(() => '?').join(', ');
        const stmt = db.prepare(`INSERT INTO "${tbl}" (${colList}) VALUES (${qMarks})`);

        for (const r of rows) {
          const vals = cols.map((c) => {
            const v = r[c];
            if (v === undefined || v === null) return null;
            if (v instanceof Date) return v.toISOString();
            if (typeof v === 'boolean') return v ? 1 : 0;
            return v;
          });
          stmt.run(...vals);
        }
      }

      db.prepare(`DELETE FROM _pg_sync_outbox`).run();
      db.prepare(`UPDATE _pg_sync_guard SET hydrating = 0 WHERE id = 1`).run();
    });
    tx();
  } finally {
    db.prepare(`UPDATE _pg_sync_guard SET hydrating = 0 WHERE id = 1`).run();
    db.pragma('foreign_keys = ON');
  }
}

let isFlushing = false;

export async function flushOutboxToSupabase(): Promise<void> {
  if (!pgPool || isFlushing) return;

  const pending = db
    .prepare(`SELECT seq, table_name, pk FROM _pg_sync_outbox ORDER BY seq ASC LIMIT 500`)
    .all() as Array<{ seq: number; table_name: DomainTable; pk: string }>;

  if (pending.length === 0) return;

  isFlushing = true;
  try {
    const maxSeq = pending[pending.length - 1].seq;

    // Deduplicate affected (table_name, pk) pairs in this batch
    const uniqueKeysByTable = new Map<DomainTable, Set<string>>();
    for (const item of pending) {
      let set = uniqueKeysByTable.get(item.table_name);
      if (!set) {
        set = new Set<string>();
        uniqueKeysByTable.set(item.table_name, set);
      }
      set.add(item.pk);
    }

    const client = await pgPool.connect();
    try {
      await client.query('BEGIN');

      // 1. Apply deletions in reverse dependency order (children first)
      for (const tbl of [...ORDERED_TABLES].reverse()) {
        const pks = uniqueKeysByTable.get(tbl);
        if (!pks || pks.size === 0) continue;

        const deletedIds: Array<string | number> = [];
        for (const pk of pks) {
          const lookupKey = tbl === 'store_settings' ? Number(pk) : pk;
          const exists = db.prepare(`SELECT 1 FROM "${tbl}" WHERE id = ?`).get(lookupKey);
          if (!exists) {
            deletedIds.push(lookupKey);
          }
        }
        if (deletedIds.length > 0) {
          const delPlaceholders = deletedIds.map((_, idx) => `$${idx + 1}`).join(', ');
          await client.query(`DELETE FROM public."${tbl}" WHERE "id" IN (${delPlaceholders})`, deletedIds);
        }
      }

      // 2. Apply inserts/updates in forward topological order (parents first)
      for (const tbl of ORDERED_TABLES) {
        const pks = uniqueKeysByTable.get(tbl);
        if (!pks || pks.size === 0) continue;

        const rowsToUpsert: Array<Record<string, unknown>> = [];
        for (const pk of pks) {
          const lookupKey = tbl === 'store_settings' ? Number(pk) : pk;
          const row = db.prepare(`SELECT * FROM "${tbl}" WHERE id = ?`).get(lookupKey) as Record<string, unknown> | undefined;
          if (row) {
            rowsToUpsert.push(row);
          }
        }

        if (tbl === 'product_categories') {
          const roots = rowsToUpsert.filter((r) => !r.parent_id);
          const children = rowsToUpsert.filter((r) => Boolean(r.parent_id));
          await upsertRowsBatchToPostgres(client, tbl, roots);
          await upsertRowsBatchToPostgres(client, tbl, children);
        } else {
          await upsertRowsBatchToPostgres(client, tbl, rowsToUpsert);
        }
      }

      await client.query('COMMIT');
      db.prepare(`DELETE FROM _pg_sync_outbox WHERE seq <= ?`).run(maxSeq);
    } catch (err) {
      await client.query('ROLLBACK').catch(() => {});
      console.error('Supabase live write-sync error (will retry):', err);
    } finally {
      client.release();
    }
  } finally {
    isFlushing = false;
  }

  // If more than 500 items were queued, continue draining immediately
  const remaining = db.prepare(`SELECT 1 FROM _pg_sync_outbox LIMIT 1`).get();
  if (remaining) {
    await flushOutboxToSupabase();
  }
}

export async function syncDatabaseWithSupabaseOnStartup(seedAndMigrateFn: () => void): Promise<void> {
  installSqliteSyncTriggers();

  if (!pgPool) {
    seedAndMigrateFn();
    return;
  }

  try {
    await initializePostgresSchema(pgPool);
    const { rows } = await pgPool.query<{ cnt: number }>(`SELECT COUNT(*)::int AS cnt FROM public.roles`);
    const pgHasData = (rows[0]?.cnt || 0) > 0;

    if (pgHasData) {
      await hydrateSqliteFromPostgres(pgPool);
      seedAndMigrateFn();
      await flushOutboxToSupabase();
      console.log('Supabase PostgreSQL connected: hydrated durable store data from Supabase.');
    } else {
      seedAndMigrateFn();
      db.prepare(`DELETE FROM _pg_sync_outbox`).run();
      await fullPushSqliteToPostgres(pgPool);
      console.log('Supabase PostgreSQL connected: created all 34 tables and pushed Original Maal store data.');
    }

    // Background safety flush loop
    setInterval(() => {
      void flushOutboxToSupabase();
    }, 1500).unref();
  } catch (err) {
    console.error('Supabase startup sync warning (continuing with local transactional engine):', err);
    seedAndMigrateFn();
  }
}
