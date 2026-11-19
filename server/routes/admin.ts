import { Router } from 'express';
import fs from 'fs';
import path from 'path';
import multer from 'multer';
import { db, uploadBufferToStorage, uploadsDir } from '../db/database.ts';
import { type AuthRequest, requireAdmin, requirePermission } from '../middleware/auth.ts';
import { dispatchNotification, getStoreSettingsFormatted } from '../services/integrations.ts';
import { newId, recordAuditLog, safeJsonParse, slugify } from '../utils/security.ts';
import { hydrateProductSummary } from './store.ts';

export const adminRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

function resolveDateRange(range: string, fromStr?: string, toStr?: string): { startIso: string; endIso: string } {
  const now = new Date();
  const endIso = toStr ? new Date(toStr + 'T23:59:59Z').toISOString() : now.toISOString();
  let start = new Date(now.getTime() - 30 * 86400 * 1000);

  if (range === 'today') {
    start = new Date(now);
    start.setHours(0, 0, 0, 0);
  } else if (range === '7d') {
    start = new Date(now.getTime() - 7 * 86400 * 1000);
  } else if (range === '30d') {
    start = new Date(now.getTime() - 30 * 86400 * 1000);
  } else if (range === 'this_month') {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
  } else if (range === 'year') {
    start = new Date(now.getFullYear(), 0, 1);
  } else if (range === 'custom' && fromStr) {
    start = new Date(fromStr + 'T00:00:00Z');
  } else if (range === 'all') {
    start = new Date('2020-01-01T00:00:00Z');
  }
  return { startIso: start.toISOString(), endIso };
}

// ============================================================================
// 1. DASHBOARD OVERVIEW
// ============================================================================
adminRouter.get('/dashboard', requireAdmin, (req, res) => {
  const range = String(req.query.range || '30d');
  const { startIso, endIso } = resolveDateRange(
    range,
    req.query.from as string | undefined,
    req.query.to as string | undefined
  );

  const allOrders = db.prepare(`SELECT * FROM orders ORDER BY created_at DESC`).all() as any[];
  const filteredOrders = allOrders.filter((o) => {
    const ts = new Date(o.created_at).getTime();
    return ts >= new Date(startIso).getTime() && ts <= new Date(endIso).getTime();
  });

  const validRevenueOrders = filteredOrders.filter((o) => !['cancelled', 'refunded'].includes(o.status));
  const totalSales = Math.round(validRevenueOrders.reduce((s, o) => s + Number(o.grand_total || 0), 0) * 100) / 100;

  const totalProducts = (db.prepare(`SELECT COUNT(*) AS cnt FROM products`).get() as { cnt: number }).cnt;
  const totalCustomers = (
    db
      .prepare(
        `SELECT COUNT(*) AS cnt FROM users u JOIN roles r ON r.id = u.role_id WHERE r.slug = 'customer'`
      )
      .get() as { cnt: number }
  ).cnt;

  const lowStockItems = db
    .prepare(
      `SELECT i.*, p.title AS product_title
       FROM inventory i
       JOIN products p ON p.id = i.product_id
       WHERE i.stock_quantity <= i.low_stock_threshold
       ORDER BY i.stock_quantity ASC LIMIT 10`
    )
    .all();

  const recentTransactions = db
    .prepare(
      `SELECT p.*, o.order_number, o.customer_name
       FROM payments p
       JOIN orders o ON o.id = p.order_id
       ORDER BY p.created_at DESC LIMIT 8`
    )
    .all();

  const bestSelling = db
    .prepare(
      `SELECT id, title, slug, sku, regular_price, sale_price, sold_count
       FROM products ORDER BY sold_count DESC LIMIT 6`
    )
    .all();

  // Build daily revenue & order chart points across last 14 buckets or filtered orders
  const dailyMap = new Map<string, { date: string; revenue: number; orders: number }>();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i * 86400 * 1000).toISOString().slice(0, 10);
    dailyMap.set(d, { date: d, revenue: 0, orders: 0 });
  }
  for (const o of validRevenueOrders) {
    const day = new Date(o.created_at).toISOString().slice(0, 10);
    const cur = dailyMap.get(day) || { date: day, revenue: 0, orders: 0 };
    cur.revenue = Math.round((cur.revenue + Number(o.grand_total || 0)) * 100) / 100;
    cur.orders += 1;
    dailyMap.set(day, cur);
  }

  const unreadNotifications = (
    db.prepare(`SELECT COUNT(*) AS cnt FROM notifications WHERE audience = 'admin' AND is_read = 0`).get() as {
      cnt: number;
    }
  ).cnt;

  res.json({
    metrics: {
      totalSales,
      totalOrders: filteredOrders.length,
      totalProducts,
      totalCustomers,
      pendingOrders: filteredOrders.filter((o) => o.status === 'pending_payment').length,
      processingOrders: filteredOrders.filter((o) => ['confirmed', 'processing', 'packed', 'shipped', 'out_for_delivery'].includes(o.status)).length,
      completedOrders: filteredOrders.filter((o) => o.status === 'delivered').length,
      cancelledOrders: filteredOrders.filter((o) => ['cancelled', 'refunded'].includes(o.status)).length,
      lowStockCount: lowStockItems.length,
      unreadNotifications,
    },
    chartSeries: Array.from(dailyMap.values()).sort((a, b) => a.date.localeCompare(b.date)),
    lowStockItems,
    recentOrders: filteredOrders.slice(0, 8),
    recentTransactions,
    bestSelling,
  });
});

// ============================================================================
// 2. PRODUCT, VARIATION, CATEGORY, TAG, ATTRIBUTE & CSV MANAGEMENT
// ============================================================================
adminRouter.get('/products', requirePermission('catalog', 'canView'), (_req, res) => {
  const rows = db
    .prepare(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM products p
       LEFT JOIN product_categories c ON c.id = p.category_id
       ORDER BY p.created_at DESC`
    )
    .all();
  res.json({ products: rows.map(hydrateProductSummary) });
});

adminRouter.post('/products', requirePermission('catalog', 'canCreate'), (req: AuthRequest, res) => {
  try {
    const b = req.body || {};
    const title = String(b.title || '').trim();
    if (!title) {
      res.status(400).json({ error: 'Product title is required.' });
      return;
    }

    const id = newId();
    const baseSlug = slugify(b.slug || title);
    const existingSlug = db.prepare(`SELECT id FROM products WHERE slug = ?`).get(baseSlug);
    const slug = existingSlug ? `${baseSlug}-${Math.floor(100 + Math.random() * 900)}` : baseSlug;
    const sku = String(b.sku || `OM-${Date.now().toString().slice(-6)}`).trim().toUpperCase();
    const productType = b.productType === 'variable' ? 'variable' : 'simple';
    const regularPrice = Math.max(0, Number(b.regularPrice || 0));
    const salePrice = b.salePrice !== '' && b.salePrice !== null && b.salePrice !== undefined ? Number(b.salePrice) : null;
    const stockQuantity = Math.max(0, Math.round(Number(b.stockQuantity ?? 10)));
    const lowStockThreshold = Math.max(0, Math.round(Number(b.lowStockThreshold ?? 5)));

    const tx = db.transaction(() => {
      db.prepare(
        `INSERT INTO products (
          id, title, slug, sku, short_description, description, product_type,
          regular_price, sale_price, category_id, tags_json, attributes_json,
          specifications_json, shipping_info, shipping_weight_kg,
          is_featured, is_best_seller, is_new_arrival, is_trending,
          visibility, publish_at, related_product_ids, upsell_product_ids, cross_sell_product_ids,
          seo_title, meta_description, canonical_url, og_image_url, is_demo
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
      ).run(
        id,
        title,
        slug,
        sku,
        String(b.shortDescription || ''),
        String(b.description || ''),
        productType,
        regularPrice,
        salePrice,
        b.categoryId || null,
        JSON.stringify(Array.isArray(b.tags) ? b.tags : []),
        JSON.stringify(Array.isArray(b.attributes) ? b.attributes : []),
        JSON.stringify(Array.isArray(b.specifications) ? b.specifications : []),
        String(b.shippingInfo || 'Ships within 24 hours. Insured tracked delivery.'),
        Number(b.shippingWeightKg || 0.5),
        b.isFeatured ? 1 : 0,
        b.isBestSeller ? 1 : 0,
        b.isNewArrival ? 1 : 0,
        b.isTrending ? 1 : 0,
        b.visibility || 'published',
        b.publishAt || null,
        JSON.stringify(Array.isArray(b.relatedProductIds) ? b.relatedProductIds : []),
        JSON.stringify(Array.isArray(b.upsellProductIds) ? b.upsellProductIds : []),
        JSON.stringify(Array.isArray(b.crossSellProductIds) ? b.crossSellProductIds : []),
        String(b.seoTitle || title),
        String(b.metaDescription || b.shortDescription || ''),
        String(b.canonicalUrl || ''),
        String(b.ogImageUrl || '')
      );

      const rawImages: Array<{ url: string; altText?: string; isFeatured?: boolean }> = Array.isArray(b.images) ? b.images : [];
      const images = rawImages.filter((img) => img && String(img.url || '').trim());
      const explicitFeaturedIdx = images.findIndex((img) => Boolean(img.isFeatured));
      const resolvedFeaturedIdx = explicitFeaturedIdx >= 0 ? explicitFeaturedIdx : 0;
      const primaryImgUrl = images[resolvedFeaturedIdx]?.url || '';

      db.prepare(
        `UPDATE products SET og_image_url = COALESCE(NULLIF(og_image_url, ''), ?) WHERE id = ?`
      ).run(primaryImgUrl, id);

      images.forEach((img, idx) => {
        db.prepare(
          `INSERT INTO product_images (id, product_id, url, alt_text, is_featured, sort_order)
           VALUES (?, ?, ?, ?, ?, ?)`
        ).run(newId(), id, img.url, img.altText || title, idx === resolvedFeaturedIdx ? 1 : 0, idx);
      });

      if (productType === 'variable' && Array.isArray(b.variations) && b.variations.length > 0) {
        for (const v of b.variations) {
          const varId = newId();
          const varSku = String(v.sku || `${sku}-${Math.floor(100 + Math.random() * 900)}`).toUpperCase();
          const varStock = Math.max(0, Math.round(Number(v.stockQuantity ?? 5)));
          db.prepare(
            `INSERT INTO product_variations (id, product_id, sku, attributes_json, regular_price, sale_price, stock_quantity, image_url, is_active)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
          ).run(
            varId,
            id,
            varSku,
            JSON.stringify(v.attributes || {}),
            Number(v.regularPrice ?? regularPrice),
            v.salePrice !== '' && v.salePrice !== null && v.salePrice !== undefined ? Number(v.salePrice) : null,
            varStock,
            String(v.imageUrl || primaryImgUrl || '')
          );

          const invId = newId();
          db.prepare(
            `INSERT INTO inventory (id, product_id, variation_id, sku, stock_quantity, reserved_quantity, low_stock_threshold)
             VALUES (?, ?, ?, ?, ?, 0, ?)`
          ).run(invId, id, varId, varSku, varStock, lowStockThreshold);

          db.prepare(
            `INSERT INTO inventory_transactions (id, inventory_id, actor_user_id, change_amount, previous_quantity, new_quantity, reason, notes)
             VALUES (?, ?, ?, ?, 0, ?, 'initial_stock', 'Product created')`
          ).run(newId(), invId, req.user!.id, varStock, varStock);
        }
      } else {
        const invId = newId();
        db.prepare(
          `INSERT INTO inventory (id, product_id, variation_id, sku, stock_quantity, reserved_quantity, low_stock_threshold)
           VALUES (?, ?, NULL, ?, ?, 0, ?)`
        ).run(invId, id, sku, stockQuantity, lowStockThreshold);

        db.prepare(
          `INSERT INTO inventory_transactions (id, inventory_id, actor_user_id, change_amount, previous_quantity, new_quantity, reason, notes)
           VALUES (?, ?, ?, ?, 0, ?, 'initial_stock', 'Product created')`
        ).run(newId(), invId, req.user!.id, stockQuantity, stockQuantity);
      }
    });

    tx();
    recordAuditLog({
      actorUserId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'product.create',
      entityType: 'product',
      entityId: id,
      details: { title, sku },
      ipAddress: req.ip,
    });

    const createdRow = db
      .prepare(`SELECT p.*, c.name AS category_name, c.slug AS category_slug FROM products p LEFT JOIN product_categories c ON c.id = p.category_id WHERE p.id = ?`)
      .get(id);
    res.status(201).json({ product: hydrateProductSummary(createdRow) });
  } catch (err: any) {
    console.error('Create product error:', err);
    res.status(400).json({ error: err.message || 'Unable to create product.' });
  }
});

adminRouter.put('/products/:id', requirePermission('catalog', 'canEdit'), (req: AuthRequest, res) => {
  try {
    const id = req.params.id;
    const existing = db.prepare(`SELECT * FROM products WHERE id = ?`).get(id) as any;
    if (!existing) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const b = req.body || {};
    const title = String(b.title || existing.title).trim();
    const slug = slugify(b.slug || existing.slug || title);
    const sku = String(b.sku || existing.sku).trim().toUpperCase();
    const productType = b.productType === 'variable' ? 'variable' : 'simple';
    const regularPrice = Math.max(0, Number(b.regularPrice ?? existing.regular_price));
    const salePrice = b.salePrice !== '' && b.salePrice !== null && b.salePrice !== undefined ? Number(b.salePrice) : null;
    const lowStockThreshold = Math.max(0, Math.round(Number(b.lowStockThreshold ?? 5)));

    const hasImagesUpdate = Array.isArray(b.images);
    const validImages: Array<{ url: string; altText?: string; isFeatured?: boolean }> = hasImagesUpdate
      ? b.images.filter((img: any) => img && String(img.url || '').trim())
      : [];
    const explicitFeaturedIdx = validImages.findIndex((img) => Boolean(img.isFeatured));
    const resolvedFeaturedIdx = explicitFeaturedIdx >= 0 ? explicitFeaturedIdx : 0;
    const primaryImgUrl = validImages[resolvedFeaturedIdx]?.url || '';
    const validUrlSet = new Set(validImages.map((img) => String(img.url)));

    let nextOgImageUrl =
      b.ogImageUrl !== undefined ? String(b.ogImageUrl) : String(existing.og_image_url || '');
    if (hasImagesUpdate && validImages.length > 0 && (!nextOgImageUrl || !validUrlSet.has(nextOgImageUrl))) {
      nextOgImageUrl = primaryImgUrl;
    }

    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE products SET
          title = ?, slug = ?, sku = ?, short_description = ?, description = ?, product_type = ?,
          regular_price = ?, sale_price = ?, category_id = ?, tags_json = ?, attributes_json = ?,
          specifications_json = ?, shipping_info = ?, shipping_weight_kg = ?,
          is_featured = ?, is_best_seller = ?, is_new_arrival = ?, is_trending = ?,
          visibility = ?, publish_at = ?, related_product_ids = ?, upsell_product_ids = ?, cross_sell_product_ids = ?,
          seo_title = ?, meta_description = ?, canonical_url = ?, og_image_url = ?, updated_at = datetime('now')
         WHERE id = ?`
      ).run(
        title,
        slug,
        sku,
        String(b.shortDescription ?? existing.short_description),
        String(b.description ?? existing.description),
        productType,
        regularPrice,
        salePrice,
        b.categoryId !== undefined ? b.categoryId || null : existing.category_id,
        JSON.stringify(Array.isArray(b.tags) ? b.tags : safeJsonParse(existing.tags_json, [])),
        JSON.stringify(Array.isArray(b.attributes) ? b.attributes : safeJsonParse(existing.attributes_json, [])),
        JSON.stringify(Array.isArray(b.specifications) ? b.specifications : safeJsonParse(existing.specifications_json, [])),
        String(b.shippingInfo ?? existing.shipping_info),
        Number(b.shippingWeightKg ?? existing.shipping_weight_kg),
        b.isFeatured !== undefined ? (b.isFeatured ? 1 : 0) : existing.is_featured,
        b.isBestSeller !== undefined ? (b.isBestSeller ? 1 : 0) : existing.is_best_seller,
        b.isNewArrival !== undefined ? (b.isNewArrival ? 1 : 0) : existing.is_new_arrival,
        b.isTrending !== undefined ? (b.isTrending ? 1 : 0) : existing.is_trending,
        b.visibility || existing.visibility,
        b.publishAt !== undefined ? b.publishAt || null : existing.publish_at,
        JSON.stringify(Array.isArray(b.relatedProductIds) ? b.relatedProductIds : safeJsonParse(existing.related_product_ids, [])),
        JSON.stringify(Array.isArray(b.upsellProductIds) ? b.upsellProductIds : safeJsonParse(existing.upsell_product_ids, [])),
        JSON.stringify(Array.isArray(b.crossSellProductIds) ? b.crossSellProductIds : safeJsonParse(existing.cross_sell_product_ids, [])),
        String(b.seoTitle ?? existing.seo_title),
        String(b.metaDescription ?? existing.meta_description),
        String(b.canonicalUrl ?? existing.canonical_url),
        nextOgImageUrl,
        id
      );

      if (hasImagesUpdate) {
        db.prepare(`DELETE FROM product_images WHERE product_id = ?`).run(id);
        validImages.forEach((img, idx) => {
          db.prepare(
            `INSERT INTO product_images (id, product_id, url, alt_text, is_featured, sort_order)
             VALUES (?, ?, ?, ?, ?, ?)`
          ).run(newId(), id, img.url, img.altText || title, idx === resolvedFeaturedIdx ? 1 : 0, idx);
        });
      }

      if (productType === 'simple' && b.stockQuantity !== undefined) {
        const nextQty = Math.max(0, Math.round(Number(b.stockQuantity)));
        const inv = db
          .prepare(`SELECT * FROM inventory WHERE product_id = ? AND variation_id IS NULL`)
          .get(id) as any;
        if (inv) {
          const delta = nextQty - Number(inv.stock_quantity);
          db.prepare(`UPDATE inventory SET sku = ?, stock_quantity = ?, low_stock_threshold = ?, updated_at = datetime('now') WHERE id = ?`).run(
            sku,
            nextQty,
            lowStockThreshold,
            inv.id
          );
          if (delta !== 0) {
            db.prepare(
              `INSERT INTO inventory_transactions (id, inventory_id, actor_user_id, change_amount, previous_quantity, new_quantity, reason, notes)
               VALUES (?, ?, ?, ?, ?, ?, 'manual_adjustment', 'Updated via Product Editor')`
            ).run(newId(), inv.id, req.user!.id, delta, inv.stock_quantity, nextQty);
          }
        } else {
          const invId = newId();
          db.prepare(
            `INSERT INTO inventory (id, product_id, variation_id, sku, stock_quantity, reserved_quantity, low_stock_threshold)
             VALUES (?, ?, NULL, ?, ?, 0, ?)`
          ).run(invId, id, sku, nextQty, lowStockThreshold);
        }
      }

      if (productType === 'variable' && Array.isArray(b.variations)) {
        const effectivePrimaryImg = hasImagesUpdate
          ? primaryImgUrl
          : String(
              (
                db
                  .prepare(
                    `SELECT url FROM product_images WHERE product_id = ? ORDER BY is_featured DESC, sort_order ASC LIMIT 1`
                  )
                  .get(id) as any
              )?.url || ''
            );
        db.prepare(`DELETE FROM inventory WHERE product_id = ?`).run(id);
        db.prepare(`DELETE FROM product_variations WHERE product_id = ?`).run(id);
        for (const v of b.variations) {
          const varId = newId();
          const varSku = String(v.sku || `${sku}-${Math.floor(100 + Math.random() * 900)}`).toUpperCase();
          const varStock = Math.max(0, Math.round(Number(v.stockQuantity ?? 5)));
          const rawVarImg = String(v.imageUrl || '');
          const varImgUrl =
            rawVarImg && (!hasImagesUpdate || validImages.length === 0 || validUrlSet.has(rawVarImg))
              ? rawVarImg
              : effectivePrimaryImg;
          db.prepare(
            `INSERT INTO product_variations (id, product_id, sku, attributes_json, regular_price, sale_price, stock_quantity, image_url, is_active)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
          ).run(
            varId,
            id,
            varSku,
            JSON.stringify(v.attributes || {}),
            Number(v.regularPrice ?? regularPrice),
            v.salePrice !== '' && v.salePrice !== null && v.salePrice !== undefined ? Number(v.salePrice) : null,
            varStock,
            varImgUrl
          );
          const invId = newId();
          db.prepare(
            `INSERT INTO inventory (id, product_id, variation_id, sku, stock_quantity, reserved_quantity, low_stock_threshold)
             VALUES (?, ?, ?, ?, ?, 0, ?)`
          ).run(invId, id, varId, varSku, varStock, lowStockThreshold);
        }
      }
    });

    tx();
    recordAuditLog({
      actorUserId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'product.update',
      entityType: 'product',
      entityId: id,
      details: { title, sku },
      ipAddress: req.ip,
    });

    const updated = db
      .prepare(`SELECT p.*, c.name AS category_name, c.slug AS category_slug FROM products p LEFT JOIN product_categories c ON c.id = p.category_id WHERE p.id = ?`)
      .get(id);
    res.json({ product: hydrateProductSummary(updated) });
  } catch (err: any) {
    console.error('Update product error:', err);
    res.status(400).json({ error: err.message || 'Unable to update product.' });
  }
});

adminRouter.post('/products/:id/duplicate', requirePermission('catalog', 'canCreate'), (req: AuthRequest, res) => {
  const src = db.prepare(`SELECT * FROM products WHERE id = ?`).get(req.params.id) as any;
  if (!src) {
    res.status(404).json({ error: 'Product not found.' });
    return;
  }

  const newProdId = newId();
  const suffix = Math.floor(100 + Math.random() * 900);
  const newSlug = `${src.slug}-copy-${suffix}`;
  const newSku = `${src.sku}-CP${suffix}`;

  const tx = db.transaction(() => {
    db.prepare(
      `INSERT INTO products (
        id, title, slug, sku, short_description, description, product_type,
        regular_price, sale_price, category_id, tags_json, attributes_json,
        specifications_json, shipping_info, shipping_weight_kg,
        is_featured, is_best_seller, is_new_arrival, is_trending,
        visibility, seo_title, meta_description, og_image_url, is_demo
      ) VALUES (?, ?, ?, ?, ?, ?, 'simple', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?, 0)`
    ).run(
      newProdId,
      `${src.title} (Copy)`,
      newSlug,
      newSku,
      src.short_description,
      src.description,
      src.regular_price,
      src.sale_price,
      src.category_id,
      src.tags_json,
      src.attributes_json,
      src.specifications_json,
      src.shipping_info,
      src.shipping_weight_kg,
      src.is_featured,
      src.is_best_seller,
      src.is_new_arrival,
      src.is_trending,
      src.seo_title,
      src.meta_description,
      src.og_image_url
    );

    const imgs = db.prepare(`SELECT * FROM product_images WHERE product_id = ?`).all(src.id) as any[];
    for (const img of imgs) {
      db.prepare(`INSERT INTO product_images (id, product_id, url, alt_text, is_featured, sort_order) VALUES (?, ?, ?, ?, ?, ?)`).run(
        newId(),
        newProdId,
        img.url,
        img.alt_text,
        img.is_featured,
        img.sort_order
      );
    }

    db.prepare(`INSERT INTO inventory (id, product_id, variation_id, sku, stock_quantity, reserved_quantity, low_stock_threshold) VALUES (?, ?, NULL, ?, 10, 0, 5)`).run(
      newId(),
      newProdId,
      newSku
    );
  });
  tx();

  res.status(201).json({ id: newProdId });
});

adminRouter.delete('/products/:id', requirePermission('catalog', 'canDelete'), (req: AuthRequest, res) => {
  db.prepare(`DELETE FROM products WHERE id = ?`).run(req.params.id);
  recordAuditLog({
    actorUserId: req.user!.id,
    actorEmail: req.user!.email,
    action: 'product.delete',
    entityType: 'product',
    entityId: req.params.id,
    ipAddress: req.ip,
  });
  res.json({ ok: true });
});

adminRouter.post('/products/bulk', requirePermission('catalog', 'canEdit'), (req: AuthRequest, res) => {
  const ids: string[] = Array.isArray(req.body?.ids) ? req.body.ids : [];
  const action = String(req.body?.action || '');
  if (!ids.length) {
    res.status(400).json({ error: 'No products selected.' });
    return;
  }

  const placeholders = ids.map(() => '?').join(',');
  if (action === 'delete') {
    db.prepare(`DELETE FROM products WHERE id IN (${placeholders})`).run(...ids);
  } else if (action === 'publish') {
    db.prepare(`UPDATE products SET visibility = 'published' WHERE id IN (${placeholders})`).run(...ids);
  } else if (action === 'draft') {
    db.prepare(`UPDATE products SET visibility = 'draft' WHERE id IN (${placeholders})`).run(...ids);
  }
  recordAuditLog({
    actorUserId: req.user!.id,
    actorEmail: req.user!.email,
    action: `product.bulk_${action}`,
    entityType: 'product',
    details: { count: ids.length },
    ipAddress: req.ip,
  });
  res.json({ ok: true, count: ids.length });
});

adminRouter.get('/products/export.csv', requirePermission('catalog', 'canView'), (_req, res) => {
  const rows = db
    .prepare(
      `SELECT p.title, p.sku, p.slug, p.product_type, p.regular_price, p.sale_price, p.visibility, c.name AS category_name,
              COALESCE((SELECT SUM(stock_quantity) FROM inventory i WHERE i.product_id = p.id), 0) AS stock
       FROM products p LEFT JOIN product_categories c ON c.id = p.category_id
       ORDER BY p.created_at DESC`
    )
    .all() as any[];

  const escapeCsv = (val: unknown) => `"${String(val ?? '').replace(/"/g, '""')}"`;
  const header = 'Title,SKU,Slug,Type,RegularPrice,SalePrice,StockQuantity,Visibility,Category\n';
  const body = rows
    .map((r) =>
      [r.title, r.sku, r.slug, r.product_type, r.regular_price, r.sale_price ?? '', r.stock, r.visibility, r.category_name ?? '']
        .map(escapeCsv)
        .join(',')
    )
    .join('\n');

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="original_maal_products_export.csv"');
  res.send(header + body);
});

adminRouter.post('/products/import-csv', requirePermission('catalog', 'canCreate'), (req: AuthRequest, res) => {
  try {
    const csvText = String(req.body?.csvText || '').trim();
    const lines = csvText.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) {
      res.status(400).json({ error: 'CSV must contain a header row and at least one product row.' });
      return;
    }

    let imported = 0;
    const tx = db.transaction(() => {
      for (let idx = 1; idx < lines.length; idx++) {
        const cols = lines[idx].split(',').map((c) => c.replace(/^"|"$/g, '').trim());
        const [title, rawSku, rawPrice, rawSalePrice, rawStock, rawVis] = cols;
        if (!title) continue;
        const prodId = newId();
        const sku = (rawSku || `CSV-${Date.now()}-${idx}`).toUpperCase();
        const slug = `${slugify(title)}-${Math.floor(100 + Math.random() * 900)}`;
        const regPrice = Math.max(0, Number(rawPrice || 49));
        const salePrice = rawSalePrice ? Number(rawSalePrice) : null;
        const stock = Math.max(0, Math.round(Number(rawStock || 15)));
        const vis = rawVis === 'draft' ? 'draft' : 'published';

        db.prepare(
          `INSERT INTO products (id, title, slug, sku, short_description, regular_price, sale_price, visibility, product_type)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'simple')`
        ).run(prodId, title, slug, sku, `Imported via CSV (${sku})`, regPrice, salePrice, vis);

        const invId = newId();
        db.prepare(
          `INSERT INTO inventory (id, product_id, variation_id, sku, stock_quantity, reserved_quantity, low_stock_threshold)
           VALUES (?, ?, NULL, ?, ?, 0, 5)`
        ).run(invId, prodId, sku, stock);

        db.prepare(
          `INSERT INTO inventory_transactions (id, inventory_id, actor_user_id, change_amount, previous_quantity, new_quantity, reason, notes)
           VALUES (?, ?, ?, ?, 0, ?, 'csv_import', 'Bulk CSV import')`
        ).run(newId(), invId, req.user!.id, stock, stock);

        imported += 1;
      }
    });
    tx();
    res.json({ imported });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'CSV import failed.' });
  }
});

// Categories, Tags & Attributes
adminRouter.get('/categories', requireAdmin, (_req, res) => {
  const categories = db.prepare(`SELECT * FROM product_categories ORDER BY sort_order ASC, name ASC`).all();
  const tags = db.prepare(`SELECT * FROM product_tags ORDER BY name ASC`).all();
  const attributes = db.prepare(`SELECT * FROM product_attributes ORDER BY name ASC`).all() as any[];
  res.json({
    categories,
    tags,
    attributes: attributes.map((a) => ({ ...a, values: safeJsonParse<string[]>(a.values_json, []) })),
  });
});

adminRouter.post('/categories', requirePermission('catalog', 'canCreate'), (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name) {
    res.status(400).json({ error: 'Category name is required.' });
    return;
  }
  const id = newId();
  const slug = slugify(req.body?.slug || name);
  db.prepare(
    `INSERT INTO product_categories (id, name, slug, description, image_url, seo_title, meta_description, sort_order, is_active)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
  ).run(
    id,
    name,
    slug,
    String(req.body?.description || ''),
    String(req.body?.imageUrl || ''),
    String(req.body?.seoTitle || name),
    String(req.body?.metaDescription || ''),
    Number(req.body?.sortOrder || 0)
  );
  res.status(201).json({ id, name, slug });
});

adminRouter.delete('/categories/:id', requirePermission('catalog', 'canDelete'), (req, res) => {
  db.prepare(`DELETE FROM product_categories WHERE id = ?`).run(req.params.id);
  res.json({ ok: true });
});

adminRouter.post('/tags', requirePermission('catalog', 'canCreate'), (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name) {
    res.status(400).json({ error: 'Tag name is required.' });
    return;
  }
  const id = newId();
  db.prepare(`INSERT OR IGNORE INTO product_tags (id, name, slug) VALUES (?, ?, ?)`).run(id, name, slugify(name));
  res.status(201).json({ id, name });
});

adminRouter.post('/attributes', requirePermission('catalog', 'canCreate'), (req, res) => {
  const name = String(req.body?.name || '').trim();
  const values = Array.isArray(req.body?.values)
    ? req.body.values
    : String(req.body?.values || '')
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean);
  if (!name) {
    res.status(400).json({ error: 'Attribute name is required.' });
    return;
  }
  const id = newId();
  db.prepare(`INSERT INTO product_attributes (id, name, slug, values_json) VALUES (?, ?, ?, ?)`).run(
    id,
    name,
    slugify(name),
    JSON.stringify(values)
  );
  res.status(201).json({ id, name, values });
});

// ============================================================================
// 3. INVENTORY MANAGEMENT & LEDGER
// ============================================================================
adminRouter.get('/inventory', requirePermission('inventory', 'canView'), (_req, res) => {
  const items = db
    .prepare(
      `SELECT i.*, p.title AS product_title, p.regular_price, p.sale_price, v.attributes_json AS variation_attrs
       FROM inventory i
       JOIN products p ON p.id = i.product_id
       LEFT JOIN product_variations v ON v.id = i.variation_id
       ORDER BY i.stock_quantity ASC`
    )
    .all() as any[];

  const transactions = db
    .prepare(
      `SELECT t.*, i.sku, p.title AS product_title, o.order_number
       FROM inventory_transactions t
       JOIN inventory i ON i.id = t.inventory_id
       JOIN products p ON p.id = i.product_id
       LEFT JOIN orders o ON o.id = t.order_id
       ORDER BY t.created_at DESC LIMIT 60`
    )
    .all();

  res.json({
    inventory: items.map((row) => ({
      ...row,
      variationAttributes: safeJsonParse<Record<string, string>>(row.variation_attrs, {}),
    })),
    transactions,
  });
});

adminRouter.post('/inventory/adjust', requirePermission('inventory', 'canEdit'), async (req: AuthRequest, res) => {
  const inventoryId = String(req.body?.inventoryId || '');
  const changeAmount = Math.round(Number(req.body?.changeAmount || 0));
  const reason = String(req.body?.reason || 'manual_adjustment');
  const notes = String(req.body?.notes || '').trim();
  const lowThreshold = req.body?.lowStockThreshold !== undefined ? Math.max(0, Number(req.body.lowStockThreshold)) : null;

  const inv = db
    .prepare(`SELECT i.*, p.title AS product_title FROM inventory i JOIN products p ON p.id = i.product_id WHERE i.id = ?`)
    .get(inventoryId) as any;

  if (!inv) {
    res.status(404).json({ error: 'Inventory record not found.' });
    return;
  }

  const prevQty = Number(inv.stock_quantity);
  const newQty = Math.max(0, prevQty + changeAmount);

  const tx = db.transaction(() => {
    db.prepare(
      `UPDATE inventory
       SET stock_quantity = ?, low_stock_threshold = COALESCE(?, low_stock_threshold), updated_at = datetime('now')
       WHERE id = ?`
    ).run(newQty, lowThreshold, inventoryId);

    if (inv.variation_id) {
      db.prepare(`UPDATE product_variations SET stock_quantity = ? WHERE id = ?`).run(newQty, inv.variation_id);
    }

    if (changeAmount !== 0) {
      db.prepare(
        `INSERT INTO inventory_transactions (id, inventory_id, actor_user_id, change_amount, previous_quantity, new_quantity, reason, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(newId(), inventoryId, req.user!.id, newQty - prevQty, prevQty, newQty, reason, notes);
    }
  });
  tx();

  if (newQty <= Number(lowThreshold ?? inv.low_stock_threshold)) {
    await dispatchNotification({
      audience: 'admin',
      type: 'low_stock',
      title: newQty === 0 ? `Out of Stock — ${inv.sku}` : `Low Stock Alert — ${inv.sku}`,
      body: `${inv.product_title} (${inv.sku}) now has ${newQty} units in stock.`,
      linkUrl: '/admin/inventory',
    });
  }

  recordAuditLog({
    actorUserId: req.user!.id,
    actorEmail: req.user!.email,
    action: 'inventory.adjust',
    entityType: 'inventory',
    entityId: inventoryId,
    details: { sku: inv.sku, prevQty, newQty, notes },
    ipAddress: req.ip,
  });

  res.json({ previousQuantity: prevQty, newQuantity: newQty });
});

// ============================================================================
// 4. COUPON & DISCOUNT MANAGEMENT
// ============================================================================
adminRouter.get('/coupons', requirePermission('coupons', 'canView'), (_req, res) => {
  const coupons = db.prepare(`SELECT * FROM coupons ORDER BY created_at DESC`).all() as any[];
  res.json({
    coupons: coupons.map((c) => ({
      ...c,
      applicableProductIds: safeJsonParse<string[]>(c.applicable_product_ids, []),
      applicableCategoryIds: safeJsonParse<string[]>(c.applicable_category_ids, []),
    })),
  });
});

adminRouter.post('/coupons', requirePermission('coupons', 'canCreate'), (req: AuthRequest, res) => {
  try {
    const b = req.body || {};
    const code = String(b.code || '').trim().toUpperCase();
    if (!code) {
      res.status(400).json({ error: 'Coupon code is required.' });
      return;
    }

    const id = newId();
    db.prepare(
      `INSERT INTO coupons (
        id, code, description, discount_type, discount_value,
        min_purchase_amount, max_discount_amount, starts_at, expires_at,
        usage_limit, per_customer_limit, applicable_product_ids, applicable_category_ids, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      code,
      String(b.description || ''),
      b.discountType || 'percentage',
      Number(b.discountValue || 0),
      Number(b.minPurchaseAmount || 0),
      b.maxDiscountAmount !== '' && b.maxDiscountAmount !== null && b.maxDiscountAmount !== undefined ? Number(b.maxDiscountAmount) : null,
      b.startsAt || null,
      b.expiresAt || null,
      b.usageLimit !== '' && b.usageLimit !== null && b.usageLimit !== undefined ? Number(b.usageLimit) : null,
      Number(b.perCustomerLimit ?? 1),
      JSON.stringify(Array.isArray(b.applicableProductIds) ? b.applicableProductIds : []),
      JSON.stringify(Array.isArray(b.applicableCategoryIds) ? b.applicableCategoryIds : []),
      b.isActive !== false ? 1 : 0
    );

    recordAuditLog({
      actorUserId: req.user!.id,
      actorEmail: req.user!.email,
      action: 'coupon.create',
      entityType: 'coupon',
      entityId: id,
      details: { code },
      ipAddress: req.ip,
    });
    res.status(201).json({ id, code });
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Could not create coupon.' });
  }
});

adminRouter.put('/coupons/:id', requirePermission('coupons', 'canEdit'), (req: AuthRequest, res) => {
  const b = req.body || {};
  db.prepare(
    `UPDATE coupons SET
      code = COALESCE(?, code),
      description = COALESCE(?, description),
      discount_type = COALESCE(?, discount_type),
      discount_value = COALESCE(?, discount_value),
      min_purchase_amount = COALESCE(?, min_purchase_amount),
      max_discount_amount = ?,
      starts_at = ?,
      expires_at = ?,
      usage_limit = ?,
      per_customer_limit = COALESCE(?, per_customer_limit),
      applicable_product_ids = COALESCE(?, applicable_product_ids),
      applicable_category_ids = COALESCE(?, applicable_category_ids),
      is_active = COALESCE(?, is_active)
     WHERE id = ?`
  ).run(
    b.code ? String(b.code).toUpperCase() : null,
    b.description ?? null,
    b.discountType ?? null,
    b.discountValue !== undefined ? Number(b.discountValue) : null,
    b.minPurchaseAmount !== undefined ? Number(b.minPurchaseAmount) : null,
    b.maxDiscountAmount !== '' && b.maxDiscountAmount !== null && b.maxDiscountAmount !== undefined ? Number(b.maxDiscountAmount) : null,
    b.startsAt || null,
    b.expiresAt || null,
    b.usageLimit !== '' && b.usageLimit !== null && b.usageLimit !== undefined ? Number(b.usageLimit) : null,
    b.perCustomerLimit !== undefined ? Number(b.perCustomerLimit) : null,
    Array.isArray(b.applicableProductIds) ? JSON.stringify(b.applicableProductIds) : null,
    Array.isArray(b.applicableCategoryIds) ? JSON.stringify(b.applicableCategoryIds) : null,
    b.isActive !== undefined ? (b.isActive ? 1 : 0) : null,
    req.params.id
  );
  res.json({ ok: true });
});

adminRouter.delete('/coupons/:id', requirePermission('coupons', 'canDelete'), (req, res) => {
  db.prepare(`DELETE FROM coupons WHERE id = ?`).run(req.params.id);
  res.json({ ok: true });
});

// ============================================================================
// 5. ORDER MANAGEMENT, SHIPMENTS, TRACKING, REFUNDS & REPORTS
// ============================================================================
adminRouter.get('/orders', requirePermission('orders', 'canView'), (req, res) => {
  const search = String(req.query.search || '').trim().toLowerCase();
  const status = String(req.query.status || '').trim();
  const from = String(req.query.from || '').trim();
  const to = String(req.query.to || '').trim();

  let orders = db.prepare(`SELECT * FROM orders ORDER BY created_at DESC`).all() as any[];

  if (search) {
    orders = orders.filter(
      (o) =>
        o.order_number.toLowerCase().includes(search) ||
        o.customer_name.toLowerCase().includes(search) ||
        o.customer_email.toLowerCase().includes(search) ||
        o.customer_phone.toLowerCase().includes(search)
    );
  }
  if (status) {
    orders = orders.filter((o) => o.status === status);
  }
  if (from) {
    orders = orders.filter((o) => new Date(o.created_at).getTime() >= new Date(from + 'T00:00:00Z').getTime());
  }
  if (to) {
    orders = orders.filter((o) => new Date(o.created_at).getTime() <= new Date(to + 'T23:59:59Z').getTime());
  }

  res.json({ orders });
});

adminRouter.get('/orders/export.csv', requirePermission('orders', 'canView'), (_req, res) => {
  const orders = db.prepare(`SELECT * FROM orders ORDER BY created_at DESC`).all() as any[];
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const header = 'OrderNumber,Date,CustomerName,Email,Phone,Status,PaymentStatus,PaymentMethod,Subtotal,Discount,Shipping,Tax,GrandTotal\n';
  const rows = orders
    .map((o) =>
      [
        o.order_number,
        o.created_at,
        o.customer_name,
        o.customer_email,
        o.customer_phone,
        o.status,
        o.payment_status,
        o.payment_method,
        o.subtotal,
        o.discount_total,
        o.shipping_fee,
        o.tax_amount,
        o.grand_total,
      ]
        .map(esc)
        .join(',')
    )
    .join('\n');

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="original_maal_orders_report.csv"');
  res.send(header + rows);
});

adminRouter.get('/orders/:id', requirePermission('orders', 'canView'), (req, res) => {
  const order = db.prepare(`SELECT * FROM orders WHERE id = ? OR order_number = ?`).get(req.params.id, req.params.id) as any;
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  const items = db.prepare(`SELECT * FROM order_items WHERE order_id = ?`).all(order.id);
  const timeline = db.prepare(`SELECT * FROM order_status_history WHERE order_id = ? ORDER BY created_at ASC`).all(order.id);
  const payments = db.prepare(`SELECT * FROM payments WHERE order_id = ? ORDER BY created_at DESC`).all(order.id);
  const shipment = db.prepare(`SELECT * FROM shipments WHERE order_id = ?`).get(order.id) as any;
  const trackingEvents = shipment
    ? db.prepare(`SELECT * FROM tracking_events WHERE shipment_id = ? ORDER BY event_timestamp DESC`).all(shipment.id)
    : [];

  res.json({
    order: {
      ...order,
      billingAddress: safeJsonParse(order.billing_address, {}),
      shippingAddress: safeJsonParse(order.shipping_address, {}),
    },
    items,
    timeline,
    payments,
    shipment,
    trackingEvents,
  });
});

adminRouter.patch('/orders/:id/status', requirePermission('orders', 'canEdit'), async (req: AuthRequest, res) => {
  const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(req.params.id) as any;
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  const newStatus = String(req.body?.status || order.status);
  const paymentStatus = req.body?.paymentStatus ? String(req.body.paymentStatus) : null;
  const note = String(req.body?.note || `Order status updated to ${newStatus.replace(/_/g, ' ')}.`).trim();
  const isCustomerVisible = req.body?.isCustomerVisible !== false ? 1 : 0;

  const tx = db.transaction(() => {
    const resolvedPayStatus =
      paymentStatus ||
      (newStatus === 'refunded' ? 'refunded' : newStatus === 'delivered' && order.payment_method === 'cod' ? 'paid' : order.payment_status);

    db.prepare(
      `UPDATE orders SET status = ?, payment_status = ?, updated_at = datetime('now') WHERE id = ?`
    ).run(newStatus, resolvedPayStatus, order.id);

    db.prepare(
      `INSERT INTO order_status_history (id, order_id, status, note, is_customer_visible, changed_by)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(newId(), order.id, newStatus, note, isCustomerVisible, req.user!.id);

    if (newStatus === 'delivered') {
      db.prepare(`UPDATE shipments SET delivered_at = datetime('now'), status = 'delivered' WHERE order_id = ?`).run(order.id);
    }

    // Automatic stock restoration on eligible cancellations or refunds!
    if ((newStatus === 'cancelled' || newStatus === 'refunded') && !order.stock_restored) {
      const items = db.prepare(`SELECT * FROM order_items WHERE order_id = ?`).all(order.id) as any[];
      for (const item of items) {
        const inv = item.variation_id
          ? (db.prepare(`SELECT * FROM inventory WHERE variation_id = ?`).get(item.variation_id) as any)
          : (db.prepare(`SELECT * FROM inventory WHERE product_id = ? AND variation_id IS NULL`).get(item.product_id) as any);

        if (inv) {
          const prev = Number(inv.stock_quantity);
          const restored = prev + Number(item.quantity);
          db.prepare(`UPDATE inventory SET stock_quantity = ?, updated_at = datetime('now') WHERE id = ?`).run(restored, inv.id);
          if (item.variation_id) {
            db.prepare(`UPDATE product_variations SET stock_quantity = ? WHERE id = ?`).run(restored, item.variation_id);
          }
          db.prepare(
            `INSERT INTO inventory_transactions (id, inventory_id, order_id, actor_user_id, change_amount, previous_quantity, new_quantity, reason, notes)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          ).run(
            newId(),
            inv.id,
            order.id,
            req.user!.id,
            Number(item.quantity),
            prev,
            restored,
            newStatus === 'refunded' ? 'order_refunded' : 'order_cancelled',
            `Restocked from ${order.order_number}`
          );
        }
      }
      db.prepare(`UPDATE orders SET stock_restored = 1 WHERE id = ?`).run(order.id);
      if (newStatus === 'refunded') {
        db.prepare(`UPDATE payments SET status = 'refunded', updated_at = datetime('now') WHERE order_id = ?`).run(order.id);
      }
    }
  });
  tx();

  if (isCustomerVisible && order.user_id) {
    await dispatchNotification({
      recipientUserId: order.user_id,
      audience: 'customer',
      type: 'order_status_changed',
      title: `Order ${order.order_number} — ${newStatus.replace(/_/g, ' ').toUpperCase()}`,
      body: note,
      linkUrl: `/account/orders/${order.order_number}`,
      customerEmail: order.customer_email,
    });
  }

  recordAuditLog({
    actorUserId: req.user!.id,
    actorEmail: req.user!.email,
    action: 'order.status_update',
    entityType: 'order',
    entityId: order.id,
    details: { orderNumber: order.order_number, from: order.status, to: newStatus },
    ipAddress: req.ip,
  });

  res.json({ ok: true, status: newStatus });
});

adminRouter.post('/orders/:id/shipment', requirePermission('orders', 'canEdit'), async (req: AuthRequest, res) => {
  const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(req.params.id) as any;
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  const shippingProvider = String(req.body?.shippingProvider || '').trim();
  const trackingNumber = String(req.body?.trackingNumber || '').trim();
  const trackingUrl = String(req.body?.trackingUrl || '').trim();
  const estimatedDeliveryDate = req.body?.estimatedDeliveryDate || null;
  const eventLabel = String(req.body?.eventLabel || '').trim();
  const eventLocation = String(req.body?.eventLocation || '').trim();
  const eventDescription = String(req.body?.eventDescription || '').trim();

  let shipment = db.prepare(`SELECT * FROM shipments WHERE order_id = ?`).get(order.id) as any;
  const shipmentId = shipment?.id || newId();

  const tx = db.transaction(() => {
    if (shipment) {
      db.prepare(
        `UPDATE shipments
         SET shipping_provider = ?, tracking_number = ?, tracking_url = ?,
             estimated_delivery_date = COALESCE(?, estimated_delivery_date),
             dispatched_at = COALESCE(dispatched_at, datetime('now')),
             status = 'in_transit', updated_at = datetime('now')
         WHERE id = ?`
      ).run(shippingProvider, trackingNumber, trackingUrl, estimatedDeliveryDate, shipmentId);
    } else {
      db.prepare(
        `INSERT INTO shipments (id, order_id, shipping_provider, tracking_number, tracking_url, dispatched_at, estimated_delivery_date, status)
         VALUES (?, ?, ?, ?, ?, datetime('now'), ?, 'in_transit')`
      ).run(shipmentId, order.id, shippingProvider, trackingNumber, trackingUrl, estimatedDeliveryDate);
    }

    if (eventLabel) {
      db.prepare(
        `INSERT INTO tracking_events (id, shipment_id, order_id, status_label, location, description)
         VALUES (?, ?, ?, ?, ?, ?)`
      ).run(newId(), shipmentId, order.id, eventLabel, eventLocation, eventDescription);
    }

    if (trackingNumber && ['confirmed', 'processing', 'packed'].includes(order.status)) {
      db.prepare(`UPDATE orders SET status = 'shipped', updated_at = datetime('now') WHERE id = ?`).run(order.id);
      db.prepare(
        `INSERT INTO order_status_history (id, order_id, status, note, is_customer_visible, changed_by)
         VALUES (?, ?, 'shipped', ?, 1, ?)`
      ).run(
        newId(),
        order.id,
        `Dispatched via ${shippingProvider || 'Courier'} (Tracking #${trackingNumber}).`,
        req.user!.id
      );
    }
  });
  tx();

  if (order.user_id) {
    await dispatchNotification({
      recipientUserId: order.user_id,
      audience: 'customer',
      type: 'tracking_updated',
      title: `Tracking Update — ${order.order_number}`,
      body: eventLabel
        ? `${eventLabel}${eventLocation ? ` (${eventLocation})` : ''} — ${shippingProvider} #${trackingNumber}`
        : `Your shipment is moving via ${shippingProvider} (Tracking #${trackingNumber}).`,
      linkUrl: `/account/orders/${order.order_number}`,
      customerEmail: order.customer_email,
    });
  }

  res.json({ ok: true });
});

// ============================================================================
// 6. CUSTOMER MANAGEMENT (CRM)
// ============================================================================
adminRouter.get('/customers', requirePermission('customers', 'canView'), (_req, res) => {
  const customers = db
    .prepare(
      `SELECT u.id, u.email, u.phone, u.status, u.last_login_at, u.created_at, u.is_demo,
              COALESCE(up.full_name, '') AS full_name,
              COALESCE(up.internal_notes, '') AS internal_notes,
              (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id) AS total_orders,
              (SELECT COUNT(*) FROM orders o WHERE o.user_id = u.id AND o.status NOT IN ('delivered','cancelled','refunded')) AS outstanding_orders,
              COALESCE((SELECT SUM(grand_total) FROM orders o WHERE o.user_id = u.id AND o.status NOT IN ('cancelled','refunded')), 0) AS total_spent
       FROM users u
       JOIN roles r ON r.id = u.role_id
       LEFT JOIN user_profiles up ON up.user_id = u.id
       WHERE r.slug = 'customer'
       ORDER BY u.created_at DESC`
    )
    .all();

  res.json({ customers });
});

adminRouter.get('/customers/:id', requirePermission('customers', 'canView'), (req, res) => {
  const customer = db
    .prepare(
      `SELECT u.*, up.full_name, up.internal_notes, up.default_billing_address, up.default_shipping_address
       FROM users u LEFT JOIN user_profiles up ON up.user_id = u.id
       WHERE u.id = ?`
    )
    .get(req.params.id) as any;

  if (!customer) {
    res.status(404).json({ error: 'Customer not found.' });
    return;
  }

  const orders = db.prepare(`SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC`).all(customer.id);
  const tickets = db.prepare(`SELECT * FROM customer_tickets WHERE user_id = ? ORDER BY created_at DESC`).all(customer.id);

  res.json({ customer, orders, tickets });
});

adminRouter.patch('/customers/:id', requirePermission('customers', 'canEdit'), (req: AuthRequest, res) => {
  const { status, internalNotes } = req.body || {};
  if (status && ['active', 'suspended', 'pending_activation'].includes(status)) {
    db.prepare(`UPDATE users SET status = ? WHERE id = ?`).run(status, req.params.id);
  }
  if (internalNotes !== undefined) {
    db.prepare(`UPDATE user_profiles SET internal_notes = ?, updated_at = datetime('now') WHERE user_id = ?`).run(
      String(internalNotes),
      req.params.id
    );
  }
  recordAuditLog({
    actorUserId: req.user!.id,
    actorEmail: req.user!.email,
    action: 'customer.update',
    entityType: 'user',
    entityId: req.params.id,
    details: { status },
    ipAddress: req.ip,
  });
  res.json({ ok: true });
});

// ============================================================================
// 7. BUILT-IN CMS: POSTS, CATEGORIES, TAGS, PAGES, MEDIA LIBRARY & SEO
// ============================================================================
adminRouter.get('/cms/link-targets', requirePermission('cms', 'canView'), (_req, res) => {
  const products = db.prepare(`SELECT title, slug FROM products WHERE visibility = 'published' ORDER BY title ASC`).all() as any[];
  const posts = db.prepare(`SELECT title, slug FROM posts WHERE status = 'published' ORDER BY title ASC`).all() as any[];
  const pages = db.prepare(`SELECT title, slug FROM pages WHERE status = 'published' ORDER BY title ASC`).all() as any[];

  res.json({
    targets: [
      ...pages.map((p) => ({ type: 'Page', title: p.title, url: `/page/${p.slug}` })),
      ...products.map((p) => ({ type: 'Product', title: p.title, url: `/product/${p.slug}` })),
      ...posts.map((p) => ({ type: 'Blog Post', title: p.title, url: `/blog/${p.slug}` })),
    ],
  });
});

adminRouter.get('/posts', requirePermission('cms', 'canView'), (_req, res) => {
  const posts = db
    .prepare(
      `SELECT p.*, c.name AS category_name
       FROM posts p LEFT JOIN post_categories c ON c.id = p.category_id
       ORDER BY p.created_at DESC`
    )
    .all() as any[];
  const categories = db.prepare(`SELECT * FROM post_categories ORDER BY name ASC`).all();
  const tags = db.prepare(`SELECT * FROM post_tags ORDER BY name ASC`).all();

  res.json({
    posts: posts.map((p) => ({
      ...p,
      tags: safeJsonParse<string[]>(p.tags_json, []),
      socialMeta: safeJsonParse<Record<string, string>>(p.social_meta_json, {}),
    })),
    categories,
    tags,
  });
});

adminRouter.post('/posts', requirePermission('cms', 'canCreate'), (req: AuthRequest, res) => {
  const b = req.body || {};
  const title = String(b.title || '').trim();
  if (!title) {
    res.status(400).json({ error: 'Post title is required.' });
    return;
  }

  const id = newId();
  const baseSlug = slugify(b.slug || title);
  const exists = db.prepare(`SELECT id FROM posts WHERE slug = ?`).get(baseSlug);
  const slug = exists ? `${baseSlug}-${Math.floor(100 + Math.random() * 900)}` : baseSlug;
  const status = ['draft', 'published', 'scheduled'].includes(b.status) ? b.status : 'draft';
  const publishedAt = b.publishedAt || (status === 'published' ? new Date().toISOString() : null);

  db.prepare(
    `INSERT INTO posts (
      id, title, slug, excerpt, content_html, featured_image_url, featured_image_alt,
      category_id, tags_json, author_id, author_name, status, published_at,
      seo_title, meta_description, canonical_url, og_image_url, social_meta_json, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`
  ).run(
    id,
    title,
    slug,
    String(b.excerpt || ''),
    String(b.contentHtml || ''),
    String(b.featuredImageUrl || ''),
    String(b.featuredImageAlt || title),
    b.categoryId || null,
    JSON.stringify(Array.isArray(b.tags) ? b.tags : []),
    req.user!.id,
    String(b.authorName || req.user!.fullName || 'Original Maal Editorial'),
    status,
    publishedAt,
    String(b.seoTitle || title),
    String(b.metaDescription || b.excerpt || ''),
    String(b.canonicalUrl || ''),
    String(b.ogImageUrl || b.featuredImageUrl || ''),
    JSON.stringify(b.socialMeta || {})
  );

  recordAuditLog({
    actorUserId: req.user!.id,
    actorEmail: req.user!.email,
    action: 'post.create',
    entityType: 'post',
    entityId: id,
    details: { title, status },
    ipAddress: req.ip,
  });

  res.status(201).json({ id, slug });
});

adminRouter.put('/posts/:id', requirePermission('cms', 'canEdit'), (req: AuthRequest, res) => {
  const b = req.body || {};
  const existing = db.prepare(`SELECT * FROM posts WHERE id = ?`).get(req.params.id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Post not found.' });
    return;
  }

  const title = String(b.title ?? existing.title).trim();
  const slug = slugify(b.slug || existing.slug || title);
  const status = ['draft', 'published', 'scheduled'].includes(b.status) ? b.status : existing.status;
  const publishedAt = b.publishedAt || (status === 'published' && !existing.published_at ? new Date().toISOString() : existing.published_at);

  db.prepare(
    `UPDATE posts SET
      title = ?, slug = ?, excerpt = ?, content_html = ?, featured_image_url = ?, featured_image_alt = ?,
      category_id = ?, tags_json = ?, author_name = ?, status = ?, published_at = ?,
      seo_title = ?, meta_description = ?, canonical_url = ?, og_image_url = ?, social_meta_json = ?,
      updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    title,
    slug,
    String(b.excerpt ?? existing.excerpt),
    String(b.contentHtml ?? existing.content_html),
    String(b.featuredImageUrl ?? existing.featured_image_url),
    String(b.featuredImageAlt ?? existing.featured_image_alt),
    b.categoryId !== undefined ? b.categoryId || null : existing.category_id,
    JSON.stringify(Array.isArray(b.tags) ? b.tags : safeJsonParse(existing.tags_json, [])),
    String(b.authorName ?? existing.author_name),
    status,
    publishedAt,
    String(b.seoTitle ?? existing.seo_title),
    String(b.metaDescription ?? existing.meta_description),
    String(b.canonicalUrl ?? existing.canonical_url),
    String(b.ogImageUrl ?? existing.og_image_url),
    JSON.stringify(b.socialMeta || safeJsonParse(existing.social_meta_json, {})),
    req.params.id
  );

  res.json({ ok: true, slug });
});

adminRouter.post('/posts/:id/duplicate', requirePermission('cms', 'canCreate'), (req: AuthRequest, res) => {
  const src = db.prepare(`SELECT * FROM posts WHERE id = ?`).get(req.params.id) as any;
  if (!src) {
    res.status(404).json({ error: 'Post not found.' });
    return;
  }
  const id = newId();
  const slug = `${src.slug}-copy-${Math.floor(100 + Math.random() * 900)}`;
  db.prepare(
    `INSERT INTO posts (
      id, title, slug, excerpt, content_html, featured_image_url, featured_image_alt,
      category_id, tags_json, author_id, author_name, status, seo_title, meta_description, og_image_url
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'draft', ?, ?, ?)`
  ).run(
    id,
    `${src.title} (Copy)`,
    slug,
    src.excerpt,
    src.content_html,
    src.featured_image_url,
    src.featured_image_alt,
    src.category_id,
    src.tags_json,
    req.user!.id,
    src.author_name,
    src.seo_title,
    src.meta_description,
    src.og_image_url
  );
  res.status(201).json({ id, slug });
});

adminRouter.delete('/posts/:id', requirePermission('cms', 'canDelete'), (req, res) => {
  db.prepare(`DELETE FROM posts WHERE id = ?`).run(req.params.id);
  res.json({ ok: true });
});

adminRouter.post('/post-categories', requirePermission('cms', 'canCreate'), (req, res) => {
  const name = String(req.body?.name || '').trim();
  if (!name) {
    res.status(400).json({ error: 'Category name required.' });
    return;
  }
  const id = newId();
  db.prepare(`INSERT INTO post_categories (id, name, slug, description) VALUES (?, ?, ?, ?)`).run(
    id,
    name,
    slugify(name),
    String(req.body?.description || '')
  );
  res.status(201).json({ id, name });
});

// Website Pages Management
adminRouter.get('/pages', requirePermission('cms', 'canView'), (_req, res) => {
  const pages = db.prepare(`SELECT * FROM pages ORDER BY title ASC`).all();
  res.json({ pages });
});

adminRouter.post('/pages', requirePermission('cms', 'canCreate'), (req: AuthRequest, res) => {
  const b = req.body || {};
  const title = String(b.title || '').trim();
  if (!title) {
    res.status(400).json({ error: 'Page title is required.' });
    return;
  }
  const id = newId();
  const slug = slugify(b.slug || title);
  db.prepare(
    `INSERT INTO pages (id, title, slug, content_html, featured_image_url, template, status, seo_title, meta_description, canonical_url, og_image_url)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  ).run(
    id,
    title,
    slug,
    String(b.contentHtml || ''),
    String(b.featuredImageUrl || ''),
    String(b.template || 'default'),
    b.status === 'draft' ? 'draft' : 'published',
    String(b.seoTitle || title),
    String(b.metaDescription || ''),
    String(b.canonicalUrl || ''),
    String(b.ogImageUrl || '')
  );
  recordAuditLog({
    actorUserId: req.user!.id,
    actorEmail: req.user!.email,
    action: 'page.create',
    entityType: 'page',
    entityId: id,
    details: { title, slug },
    ipAddress: req.ip,
  });
  res.status(201).json({ id, slug });
});

adminRouter.put('/pages/:id', requirePermission('cms', 'canEdit'), (req, res) => {
  const b = req.body || {};
  const existing = db.prepare(`SELECT * FROM pages WHERE id = ?`).get(req.params.id) as any;
  if (!existing) {
    res.status(404).json({ error: 'Page not found.' });
    return;
  }
  const title = String(b.title ?? existing.title).trim();
  const slug = slugify(b.slug || existing.slug || title);
  db.prepare(
    `UPDATE pages SET
      title = ?, slug = ?, content_html = ?, featured_image_url = ?, template = ?,
      status = ?, seo_title = ?, meta_description = ?, canonical_url = ?, og_image_url = ?,
      updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    title,
    slug,
    String(b.contentHtml ?? existing.content_html),
    String(b.featuredImageUrl ?? existing.featured_image_url),
    String(b.template ?? existing.template),
    b.status || existing.status,
    String(b.seoTitle ?? existing.seo_title),
    String(b.metaDescription ?? existing.meta_description),
    String(b.canonicalUrl ?? existing.canonical_url),
    String(b.ogImageUrl ?? existing.og_image_url),
    req.params.id
  );
  res.json({ ok: true, slug });
});

adminRouter.delete('/pages/:id', requirePermission('cms', 'canDelete'), (req, res) => {
  db.prepare(`DELETE FROM pages WHERE id = ?`).run(req.params.id);
  res.json({ ok: true });
});

// Media Library Upload & Management
adminRouter.get('/media', requireAdmin, (_req, res) => {
  const media = db.prepare(`SELECT * FROM media_library ORDER BY created_at DESC`).all();
  res.json({ media });
});

adminRouter.post('/media/upload', requireAdmin, upload.single('file'), async (req: AuthRequest, res) => {
  try {
    if (!req.file) {
      res.status(400).json({ error: 'Please select an image or media file to upload.' });
      return;
    }

    const allowedPrefixes = ['image/', 'video/', 'application/pdf'];
    if (!allowedPrefixes.some((p) => req.file!.mimetype.startsWith(p))) {
      res.status(400).json({ error: 'Unsupported file format. Upload images, videos, or PDFs.' });
      return;
    }

    const { fileUrl, storagePath } = await uploadBufferToStorage(
      req.file.originalname,
      req.file.buffer,
      req.file.mimetype
    );

    const id = newId();
    db.prepare(
      `INSERT INTO media_library (id, file_name, file_url, storage_path, mime_type, size_bytes, alt_text, caption, uploaded_by)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      req.file.originalname,
      fileUrl,
      storagePath,
      req.file.mimetype,
      req.file.size,
      String(req.body?.altText || req.file.originalname),
      String(req.body?.caption || ''),
      req.user!.id
    );

    res.status(201).json({
      media: {
        id,
        file_name: req.file.originalname,
        file_url: fileUrl,
        alt_text: String(req.body?.altText || req.file.originalname),
      },
    });
  } catch (err) {
    console.error('Media upload error:', err);
    res.status(500).json({ error: 'File upload failed.' });
  }
});

adminRouter.delete('/media/:id', requirePermission('cms', 'canDelete'), (req, res) => {
  const mediaRow = db.prepare(`SELECT storage_path FROM media_library WHERE id = ?`).get(req.params.id) as
    | { storage_path?: string }
    | undefined;
  db.prepare(`DELETE FROM media_library WHERE id = ?`).run(req.params.id);
  if (mediaRow?.storage_path?.startsWith('local:')) {
    const fileName = path.basename(mediaRow.storage_path.slice('local:'.length));
    db.prepare(`DELETE FROM media_blobs WHERE file_name = ?`).run(fileName);
    const localFile = path.join(uploadsDir, fileName);
    if (fs.existsSync(localFile)) {
      try {
        fs.unlinkSync(localFile);
      } catch {
        // Ignore filesystem unlink errors
      }
    }
  }
  res.json({ ok: true });
});

// ============================================================================
// 8. SUPPORT INBOX, ANALYTICS, NOTIFICATIONS, ROLES, SETTINGS & AUDIT LOGS
// ============================================================================
adminRouter.get('/tickets', requirePermission('support', 'canView'), (_req, res) => {
  const tickets = db.prepare(`SELECT * FROM customer_tickets ORDER BY updated_at DESC`).all();
  res.json({ tickets });
});

adminRouter.get('/tickets/:id', requirePermission('support', 'canView'), (req, res) => {
  const ticket = db.prepare(`SELECT * FROM customer_tickets WHERE id = ?`).get(req.params.id) as any;
  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found.' });
    return;
  }
  const messages = db
    .prepare(`SELECT * FROM ticket_messages WHERE ticket_id = ? ORDER BY created_at ASC`)
    .all(ticket.id) as any[];
  res.json({
    ticket,
    messages: messages.map((m) => ({
      ...m,
      attachments: safeJsonParse<Array<{ name: string; url: string }>>(m.attachments_json, []),
    })),
  });
});

adminRouter.post('/tickets/:id/reply', requirePermission('support', 'canEdit'), async (req: AuthRequest, res) => {
  const ticket = db.prepare(`SELECT * FROM customer_tickets WHERE id = ?`).get(req.params.id) as any;
  if (!ticket) {
    res.status(404).json({ error: 'Ticket not found.' });
    return;
  }

  const message = String(req.body?.message || '').trim();
  const nextStatus = String(req.body?.status || 'awaiting_customer');
  const priority = String(req.body?.priority || ticket.priority);

  if (message) {
    db.prepare(
      `INSERT INTO ticket_messages (id, ticket_id, sender_user_id, sender_role, sender_name, message, attachments_json)
       VALUES (?, ?, ?, 'admin', ?, ?, '[]')`
    ).run(newId(), ticket.id, req.user!.id, req.user!.fullName || 'Support Concierge', message);
  }

  db.prepare(`UPDATE customer_tickets SET status = ?, priority = ?, updated_at = datetime('now') WHERE id = ?`).run(
    nextStatus,
    priority,
    ticket.id
  );

  if (message && ticket.user_id) {
    await dispatchNotification({
      recipientUserId: ticket.user_id,
      audience: 'customer',
      type: 'ticket_reply',
      title: `Support Reply on ${ticket.ticket_number}`,
      body: message.slice(0, 140),
      linkUrl: `/account/support`,
      customerEmail: ticket.customer_email,
    });
  }

  res.json({ ok: true });
});

// Comprehensive Live Database Analytics & Reporting
adminRouter.get('/analytics', requirePermission('analytics', 'canView'), (_req, res) => {
  const orders = db.prepare(`SELECT * FROM orders ORDER BY created_at ASC`).all() as any[];
  const activeOrders = orders.filter((o) => !['cancelled', 'refunded'].includes(o.status));
  const refundedOrders = orders.filter((o) => o.status === 'refunded');

  const totalRevenue = Math.round(activeOrders.reduce((s, o) => s + Number(o.grand_total || 0), 0) * 100) / 100;
  const avgOrderValue = activeOrders.length > 0 ? Math.round((totalRevenue / activeOrders.length) * 100) / 100 : 0;
  const refundTotal = Math.round(refundedOrders.reduce((s, o) => s + Number(o.grand_total || 0), 0) * 100) / 100;

  // Daily, Weekly, Monthly, Yearly sales
  const now = Date.now();
  const sumWithinDays = (days: number) =>
    Math.round(
      activeOrders
        .filter((o) => now - new Date(o.created_at).getTime() <= days * 86400 * 1000)
        .reduce((s, o) => s + Number(o.grand_total || 0), 0) * 100
    ) / 100;

  // Sales by payment method
  const byGatewayMap = new Map<string, { gateway: string; count: number; revenue: number }>();
  for (const o of activeOrders) {
    const g = o.payment_method || 'unknown';
    const cur = byGatewayMap.get(g) || { gateway: g, count: 0, revenue: 0 };
    cur.count += 1;
    cur.revenue = Math.round((cur.revenue + Number(o.grand_total || 0)) * 100) / 100;
    byGatewayMap.set(g, cur);
  }

  // Top performing categories
  const categoryStats = db
    .prepare(
      `SELECT COALESCE(c.name, 'Uncategorized') AS category_name,
              SUM(oi.quantity) AS units_sold,
              ROUND(SUM(oi.line_total), 2) AS revenue
       FROM order_items oi
       JOIN orders o ON o.id = oi.order_id
       LEFT JOIN products p ON p.id = oi.product_id
       LEFT JOIN product_categories c ON c.id = p.category_id
       WHERE o.status NOT IN ('cancelled', 'refunded')
       GROUP BY COALESCE(c.name, 'Uncategorized')
       ORDER BY revenue DESC`
    )
    .all();

  const popularProducts = db
    .prepare(
      `SELECT p.title, p.sku, p.sold_count,
              COALESCE((SELECT ROUND(SUM(oi.line_total), 2) FROM order_items oi JOIN orders o ON o.id = oi.order_id WHERE oi.product_id = p.id AND o.status NOT IN ('cancelled','refunded')), 0) AS revenue
       FROM products p
       ORDER BY p.sold_count DESC LIMIT 8`
    )
    .all();

  const couponStats = db
    .prepare(
      `SELECT c.code, c.discount_type, c.used_count,
              COALESCE((SELECT ROUND(SUM(cu.discount_applied), 2) FROM coupon_usage cu WHERE cu.coupon_id = c.id), 0) AS total_discounted
       FROM coupons c ORDER BY c.used_count DESC`
    )
    .all();

  // New vs Returning Customers
  const emailOrderCounts = new Map<string, number>();
  for (const o of activeOrders) {
    const em = String(o.customer_email || '').toLowerCase();
    emailOrderCounts.set(em, (emailOrderCounts.get(em) || 0) + 1);
  }
  let newCustomersCount = 0;
  let returningCustomersCount = 0;
  for (const cnt of emailOrderCounts.values()) {
    if (cnt > 1) returningCustomersCount += 1;
    else newCustomersCount += 1;
  }

  // Inventory valuation
  const invValuation = db
    .prepare(
      `SELECT COUNT(*) AS sku_count,
              COALESCE(SUM(i.stock_quantity), 0) AS total_units,
              COALESCE(ROUND(SUM(i.stock_quantity * COALESCE(p.sale_price, p.regular_price)), 2), 0) AS retail_value
       FROM inventory i JOIN products p ON p.id = i.product_id`
    )
    .get();

  res.json({
    summary: {
      totalRevenue,
      dailySales: sumWithinDays(1),
      weeklySales: sumWithinDays(7),
      monthlySales: sumWithinDays(30),
      yearlySales: sumWithinDays(365),
      totalOrders: orders.length,
      completedOrders: activeOrders.length,
      avgOrderValue,
      refundCount: refundedOrders.length,
      refundTotal,
      conversionRatePercent: orders.length > 0 ? Math.round((activeOrders.length / Math.max(orders.length, 1)) * 1000) / 10 : 0,
      newCustomersCount,
      returningCustomersCount,
    },
    salesByPaymentMethod: Array.from(byGatewayMap.values()),
    categoryStats,
    popularProducts,
    couponStats,
    inventoryValuation: invValuation,
  });
});

// Admin Notifications
adminRouter.get('/notifications', requireAdmin, (_req, res) => {
  const notifications = db
    .prepare(`SELECT * FROM notifications WHERE audience = 'admin' ORDER BY created_at DESC LIMIT 50`)
    .all();
  res.json({ notifications });
});

adminRouter.patch('/notifications/mark-all-read', requireAdmin, (_req, res) => {
  db.prepare(`UPDATE notifications SET is_read = 1 WHERE audience = 'admin'`).run();
  res.json({ ok: true });
});

// Settings & Multi-Gateway Payment Configuration
adminRouter.get('/settings', requirePermission('settings', 'canView'), (_req, res) => {
  const storeSettings = getStoreSettingsFormatted();
  const gateways = db.prepare(`SELECT * FROM payment_gateway_settings ORDER BY sort_order ASC`).all() as any[];
  const shippingMethods = db.prepare(`SELECT * FROM shipping_methods ORDER BY base_fee ASC`).all();
  const transactions = db
    .prepare(
      `SELECT p.*, o.order_number, o.customer_name
       FROM payments p JOIN orders o ON o.id = p.order_id
       ORDER BY p.created_at DESC LIMIT 30`
    )
    .all();

  res.json({
    storeSettings,
    paymentGateways: gateways.map((g) => ({
      ...g,
      isEnabled: Boolean(g.is_enabled),
      serverSecretConfigured: g.env_secret_key_name ? Boolean((process.env[g.env_secret_key_name] || '').trim()) : true,
    })),
    shippingMethods,
    transactions,
  });
});

adminRouter.put('/settings/store', requirePermission('settings', 'canEdit'), (req: AuthRequest, res) => {
  const b = req.body || {};
  db.prepare(
    `UPDATE store_settings SET
      store_name = COALESCE(?, store_name),
      tagline = COALESCE(?, tagline),
      logo_url = COALESCE(?, logo_url),
      favicon_url = COALESCE(?, favicon_url),
      business_email = COALESCE(?, business_email),
      contact_phone = COALESCE(?, contact_phone),
      whatsapp_number = COALESCE(?, whatsapp_number),
      whatsapp_cloud_enabled = COALESCE(?, whatsapp_cloud_enabled),
      store_address = COALESCE(?, store_address),
      currency_code = COALESCE(?, currency_code),
      currency_symbol = COALESCE(?, currency_symbol),
      timezone = COALESCE(?, timezone),
      tax_rate_percent = COALESCE(?, tax_rate_percent),
      announcement_bar_items = COALESCE(?, announcement_bar_items),
      social_links = COALESCE(?, social_links),
      email_templates = COALESCE(?, email_templates),
      robots_txt = COALESCE(?, robots_txt),
      updated_at = datetime('now')
     WHERE id = 1`
  ).run(
    b.storeName ?? null,
    b.tagline ?? null,
    b.logoUrl ?? null,
    b.faviconUrl ?? null,
    b.businessEmail ?? null,
    b.contactPhone ?? null,
    b.whatsappNumber ? String(b.whatsappNumber).replace(/[^0-9]/g, '') : null,
    b.whatsappCloudEnabled !== undefined ? (b.whatsappCloudEnabled ? 1 : 0) : null,
    b.storeAddress ?? null,
    b.currencyCode ?? null,
    b.currencySymbol ?? null,
    b.timezone ?? null,
    b.taxRatePercent !== undefined ? Number(b.taxRatePercent) : null,
    Array.isArray(b.announcementBarItems) ? JSON.stringify(b.announcementBarItems) : null,
    b.socialLinks ? JSON.stringify(b.socialLinks) : null,
    b.emailTemplates ? JSON.stringify(b.emailTemplates) : null,
    b.robotsTxt ?? null
  );

  if (Array.isArray(b.shippingMethods)) {
    for (const sm of b.shippingMethods) {
      if (sm.id) {
        db.prepare(
          `UPDATE shipping_methods SET name = ?, base_fee = ?, free_shipping_threshold = ?, estimated_days_min = ?, estimated_days_max = ?, is_active = ? WHERE id = ?`
        ).run(
          sm.name,
          Number(sm.base_fee ?? sm.baseFee ?? 0),
          sm.free_shipping_threshold !== '' && sm.free_shipping_threshold !== null ? Number(sm.free_shipping_threshold) : null,
          Number(sm.estimated_days_min ?? 2),
          Number(sm.estimated_days_max ?? 5),
          sm.is_active ? 1 : 0,
          sm.id
        );
      }
    }
  }

  recordAuditLog({
    actorUserId: req.user!.id,
    actorEmail: req.user!.email,
    action: 'settings.update_store',
    entityType: 'store_settings',
    entityId: '1',
    ipAddress: req.ip,
  });

  res.json({ ok: true, storeSettings: getStoreSettingsFormatted() });
});

adminRouter.put('/settings/payment-gateways/:id', requirePermission('settings', 'canEdit'), (req: AuthRequest, res) => {
  const b = req.body || {};
  db.prepare(
    `UPDATE payment_gateway_settings SET
      display_name = COALESCE(?, display_name),
      description = COALESCE(?, description),
      is_enabled = COALESCE(?, is_enabled),
      mode = COALESCE(?, mode),
      merchant_id = COALESCE(?, merchant_id),
      public_key = COALESCE(?, public_key),
      env_secret_key_name = COALESCE(?, env_secret_key_name),
      instructions = COALESCE(?, instructions),
      updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    b.displayName ?? null,
    b.description ?? null,
    b.isEnabled !== undefined ? (b.isEnabled ? 1 : 0) : null,
    b.mode === 'live' ? 'live' : b.mode === 'test' ? 'test' : null,
    b.merchantId ?? null,
    b.publicKey ?? null,
    b.envSecretKeyName ?? null,
    b.instructions ?? null,
    req.params.id
  );

  recordAuditLog({
    actorUserId: req.user!.id,
    actorEmail: req.user!.email,
    action: 'settings.update_payment_gateway',
    entityType: 'payment_gateway',
    entityId: req.params.id,
    details: { mode: b.mode, isEnabled: b.isEnabled },
    ipAddress: req.ip,
  });
  res.json({ ok: true });
});

// Roles, Configurable Permissions & Audit Logs
adminRouter.get('/roles', requirePermission('roles', 'canView'), (_req, res) => {
  const roles = db.prepare(`SELECT * FROM roles ORDER BY created_at ASC`).all() as any[];
  const permissions = db.prepare(`SELECT * FROM permissions`).all() as any[];
  const staffUsers = db
    .prepare(
      `SELECT u.id, u.email, u.status, r.id AS role_id, r.name AS role_name, r.slug AS role_slug, COALESCE(up.full_name, '') AS full_name
       FROM users u JOIN roles r ON r.id = u.role_id LEFT JOIN user_profiles up ON up.user_id = u.id
       WHERE r.slug != 'customer'`
    )
    .all();

  const auditLogs = db.prepare(`SELECT * FROM audit_logs ORDER BY created_at DESC LIMIT 80`).all();

  res.json({ roles, permissions, staffUsers, auditLogs });
});

adminRouter.put('/roles/:roleId/permissions', requirePermission('roles', 'canEdit'), (req: AuthRequest, res) => {
  const role = db.prepare(`SELECT * FROM roles WHERE id = ?`).get(req.params.roleId) as any;
  if (!role || role.slug === 'super_admin') {
    res.status(400).json({ error: 'Super Admin permissions are locked to full access.' });
    return;
  }

  const updates: Array<{ module: string; canView: boolean; canCreate: boolean; canEdit: boolean; canDelete: boolean }> =
    Array.isArray(req.body?.permissions) ? req.body.permissions : [];

  const tx = db.transaction(() => {
    for (const p of updates) {
      db.prepare(
        `INSERT INTO permissions (id, role_id, module, can_view, can_create, can_edit, can_delete)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(role_id, module) DO UPDATE SET
           can_view = excluded.can_view,
           can_create = excluded.can_create,
           can_edit = excluded.can_edit,
           can_delete = excluded.can_delete`
      ).run(
        newId(),
        role.id,
        p.module,
        p.canView ? 1 : 0,
        p.canCreate ? 1 : 0,
        p.canEdit ? 1 : 0,
        p.canDelete ? 1 : 0
      );
    }
  });
  tx();

  recordAuditLog({
    actorUserId: req.user!.id,
    actorEmail: req.user!.email,
    action: 'role.update_permissions',
    entityType: 'role',
    entityId: role.id,
    details: { roleName: role.name },
    ipAddress: req.ip,
  });

  res.json({ ok: true });
});

// Clear initial is_demo seed records on demand while preserving admin account
adminRouter.post('/demo-data/purge', requirePermission('settings', 'canEdit'), (req: AuthRequest, res) => {
  const tx = db.transaction(() => {
    db.prepare(`DELETE FROM orders WHERE is_demo = 1`).run();
    db.prepare(`DELETE FROM products WHERE is_demo = 1`).run();
    db.prepare(`DELETE FROM coupons WHERE is_demo = 1`).run();
    db.prepare(`DELETE FROM posts WHERE is_demo = 1`).run();
  });
  tx();

  recordAuditLog({
    actorUserId: req.user!.id,
    actorEmail: req.user!.email,
    action: 'system.purge_demo_records',
    entityType: 'database',
    ipAddress: req.ip,
  });

  res.json({ message: 'All initial demo catalog, order, coupon, and blog records have been removed.' });
});
