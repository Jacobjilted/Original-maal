import { Router } from 'express';
import multer from 'multer';
import { db, uploadBufferToStorage } from '../db/database.ts';
import { authenticateOptional, type AuthRequest } from '../middleware/auth.ts';
import {
  dispatchNotification,
  dispatchWhatsAppAdminOrderAlert,
  getPublicGatewayList,
  getStoreSettingsFormatted,
  initiateGatewayPayment,
  verifyPaymentCallbackSignature,
} from '../services/integrations.ts';
import {
  generateOpaqueToken,
  generateOrderNumber,
  generateTicketNumber,
  newId,
  safeJsonParse,
} from '../utils/security.ts';

export const storeRouter = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 8 * 1024 * 1024 } });

export function hydrateProductSummary(row: any) {
  const images = db
    .prepare(`SELECT id, url, alt_text, is_featured, sort_order FROM product_images WHERE product_id = ? ORDER BY is_featured DESC, sort_order ASC`)
    .all(row.id) as Array<{ id: string; url: string; alt_text: string; is_featured: number; sort_order: number }>;

  const variations = db
    .prepare(`SELECT id, sku, attributes_json, regular_price, sale_price, stock_quantity, image_url, is_active FROM product_variations WHERE product_id = ? AND is_active = 1`)
    .all(row.id) as any[];

  const invRows = db
    .prepare(`SELECT stock_quantity, low_stock_threshold, variation_id FROM inventory WHERE product_id = ?`)
    .all(row.id) as Array<{ stock_quantity: number; low_stock_threshold: number; variation_id: string | null }>;

  const totalStock =
    row.product_type === 'variable' && variations.length > 0
      ? variations.reduce((acc, v) => acc + Number(v.stock_quantity || 0), 0)
      : invRows.reduce((acc, inv) => acc + Number(inv.stock_quantity || 0), 0);

  const regularPrice = Number(row.regular_price || 0);
  const salePrice = row.sale_price !== null && row.sale_price !== undefined && Number(row.sale_price) > 0 ? Number(row.sale_price) : null;
  const effectivePrice = salePrice !== null && salePrice < regularPrice ? salePrice : regularPrice;
  const discountPercent =
    salePrice !== null && regularPrice > 0 && salePrice < regularPrice
      ? Math.round(((regularPrice - salePrice) / regularPrice) * 100)
      : 0;

  return {
    id: row.id,
    title: row.title,
    slug: row.slug,
    sku: row.sku,
    shortDescription: row.short_description,
    description: row.description,
    productType: row.product_type,
    regularPrice,
    salePrice,
    effectivePrice,
    discountPercent,
    categoryId: row.category_id,
    categoryName: row.category_name || 'Uncategorized',
    categorySlug: row.category_slug || '',
    tags: safeJsonParse<string[]>(row.tags_json, []),
    attributes: safeJsonParse<Array<{ name: string; values: string[] }>>(row.attributes_json, []),
    specifications: safeJsonParse<Array<{ label: string; value: string }>>(row.specifications_json, []),
    shippingInfo: row.shipping_info,
    shippingWeightKg: Number(row.shipping_weight_kg || 0.5),
    isFeatured: Boolean(row.is_featured),
    isBestSeller: Boolean(row.is_best_seller),
    isNewArrival: Boolean(row.is_new_arrival),
    isTrending: Boolean(row.is_trending),
    visibility: row.visibility,
    featuredImage: images[0]?.url || '',
    images: images.map((img) => ({
      id: img.id,
      url: img.url,
      altText: img.alt_text || row.title,
      isFeatured: Boolean(img.is_featured),
    })),
    variations: variations.map((v) => ({
      id: v.id,
      sku: v.sku,
      attributes: safeJsonParse<Record<string, string>>(v.attributes_json, {}),
      regularPrice: Number(v.regular_price || regularPrice),
      salePrice: v.sale_price !== null && v.sale_price !== undefined ? Number(v.sale_price) : null,
      stockQuantity: Number(v.stock_quantity || 0),
      imageUrl: v.image_url || images[0]?.url || '',
    })),
    stockQuantity: totalStock,
    inStock: totalStock > 0,
    ratingAvg: Number(row.rating_avg || 0),
    reviewCount: Number(row.review_count || 0),
    soldCount: Number(row.sold_count || 0),
    seoTitle: row.seo_title || row.title,
    metaDescription: row.meta_description || row.short_description,
    canonicalUrl: row.canonical_url || '',
    ogImageUrl: row.og_image_url || images[0]?.url || '',
    isDemo: Boolean(row.is_demo),
    createdAt: row.created_at,
  };
}

export function validateCouponForCart(params: {
  code: string;
  subtotal: number;
  shippingFee: number;
  customerEmail?: string;
  items: Array<{ productId: string; categoryId?: string | null; lineTotal: number }>;
}) {
  const code = params.code.trim().toUpperCase();
  if (!code) {
    throw new Error('Please enter a coupon code.');
  }

  const coupon = db.prepare(`SELECT * FROM coupons WHERE upper(code) = ?`).get(code) as any;
  if (!coupon || !coupon.is_active) {
    throw new Error('Invalid or inactive coupon code.');
  }

  const now = Date.now();
  if (coupon.starts_at && new Date(coupon.starts_at).getTime() > now) {
    throw new Error('This coupon promotion has not started yet.');
  }
  if (coupon.expires_at && new Date(coupon.expires_at).getTime() < now) {
    throw new Error('This coupon has expired.');
  }
  if (coupon.usage_limit !== null && coupon.usage_limit !== undefined && Number(coupon.used_count) >= Number(coupon.usage_limit)) {
    throw new Error('This coupon has reached its maximum usage limit.');
  }

  if (params.customerEmail && coupon.per_customer_limit) {
    const usedByEmail = db
      .prepare(`SELECT COUNT(*) AS cnt FROM coupon_usage WHERE coupon_id = ? AND lower(customer_email) = ?`)
      .get(coupon.id, params.customerEmail.toLowerCase()) as { cnt: number };
    if (usedByEmail.cnt >= Number(coupon.per_customer_limit)) {
      throw new Error('You have already used this coupon the maximum allowed times.');
    }
  }

  if (params.subtotal < Number(coupon.min_purchase_amount || 0)) {
    throw new Error(`Minimum order subtotal of $${Number(coupon.min_purchase_amount).toFixed(2)} required for ${coupon.code}.`);
  }

  const allowedProds = safeJsonParse<string[]>(coupon.applicable_product_ids, []);
  const allowedCats = safeJsonParse<string[]>(coupon.applicable_category_ids, []);
  let eligibleSubtotal = params.subtotal;

  if (allowedProds.length > 0 || allowedCats.length > 0) {
    eligibleSubtotal = params.items
      .filter(
        (item) =>
          (allowedProds.length === 0 || allowedProds.includes(item.productId)) &&
          (allowedCats.length === 0 || (item.categoryId && allowedCats.includes(item.categoryId)))
      )
      .reduce((acc, item) => acc + item.lineTotal, 0);

    if (eligibleSubtotal <= 0) {
      throw new Error('None of the items in your cart qualify for this coupon.');
    }
  }

  let discountAmount = 0;
  let freeShipping = false;

  if (coupon.discount_type === 'free_shipping') {
    freeShipping = true;
    discountAmount = params.shippingFee;
  } else if (coupon.discount_type === 'fixed') {
    discountAmount = Math.min(eligibleSubtotal, Number(coupon.discount_value || 0));
  } else if (coupon.discount_type === 'percentage') {
    discountAmount = (eligibleSubtotal * Number(coupon.discount_value || 0)) / 100;
    if (coupon.max_discount_amount !== null && coupon.max_discount_amount !== undefined && Number(coupon.max_discount_amount) > 0) {
      discountAmount = Math.min(discountAmount, Number(coupon.max_discount_amount));
    }
  }

  discountAmount = Math.round(discountAmount * 100) / 100;
  return {
    couponId: coupon.id as string,
    code: coupon.code as string,
    description: coupon.description as string,
    discountType: coupon.discount_type as string,
    discountAmount,
    freeShipping,
  };
}

storeRouter.get('/bootstrap', (_req, res) => {
  const settings = getStoreSettingsFormatted();
  const categories = db
    .prepare(
      `SELECT c.*, (SELECT COUNT(*) FROM products p WHERE p.category_id = c.id AND p.visibility = 'published') AS product_count
       FROM product_categories c
       WHERE c.is_active = 1
       ORDER BY c.sort_order ASC, c.name ASC`
    )
    .all();
  const tags = db.prepare(`SELECT * FROM product_tags ORDER BY name ASC`).all();
  const shippingMethods = db.prepare(`SELECT * FROM shipping_methods WHERE is_active = 1 ORDER BY base_fee ASC`).all();
  const paymentGateways = getPublicGatewayList();
  const pages = db.prepare(`SELECT title, slug, template FROM pages WHERE status = 'published' ORDER BY title ASC`).all();

  res.json({
    settings,
    categories,
    tags,
    shippingMethods,
    paymentGateways,
    pages,
  });
});

storeRouter.get('/products', (req, res) => {
  try {
    const search = String(req.query.search || '').trim().toLowerCase();
    const categorySlug = String(req.query.category || '').trim();
    const tag = String(req.query.tag || '').trim();
    const collection = String(req.query.collection || '').trim();
    const inStockOnly = req.query.inStock === 'true';
    const minPrice = req.query.minPrice !== undefined && req.query.minPrice !== '' ? Number(req.query.minPrice) : null;
    const maxPrice = req.query.maxPrice !== undefined && req.query.maxPrice !== '' ? Number(req.query.maxPrice) : null;
    const minRating = req.query.minRating !== undefined && req.query.minRating !== '' ? Number(req.query.minRating) : null;
    const sort = String(req.query.sort || 'popular');
    const page = Math.max(1, Number(req.query.page || 1));
    const limit = Math.min(48, Math.max(1, Number(req.query.limit || 12)));

    // Auto-publish scheduled products whose publish_at has arrived
    db.prepare(
      `UPDATE products SET visibility = 'published'
       WHERE visibility = 'scheduled' AND publish_at IS NOT NULL AND datetime(publish_at) <= datetime('now')`
    ).run();

    const rows = db
      .prepare(
        `SELECT p.*, c.name AS category_name, c.slug AS category_slug
         FROM products p
         LEFT JOIN product_categories c ON c.id = p.category_id
         WHERE p.visibility = 'published'`
      )
      .all() as any[];

    let items = rows.map(hydrateProductSummary);

    if (search) {
      items = items.filter(
        (p) =>
          p.title.toLowerCase().includes(search) ||
          p.shortDescription.toLowerCase().includes(search) ||
          p.sku.toLowerCase().includes(search) ||
          p.categoryName.toLowerCase().includes(search) ||
          p.tags.some((t) => t.toLowerCase().includes(search))
      );
    }

    if (categorySlug) {
      items = items.filter((p) => p.categorySlug === categorySlug);
    }

    if (tag) {
      items = items.filter((p) => p.tags.some((t) => t.toLowerCase() === tag.toLowerCase()));
    }

    if (collection === 'featured') items = items.filter((p) => p.isFeatured);
    if (collection === 'best_sellers') items = items.filter((p) => p.isBestSeller);
    if (collection === 'new_arrivals') items = items.filter((p) => p.isNewArrival);
    if (collection === 'trending') items = items.filter((p) => p.isTrending);
    if (collection === 'special_offers') items = items.filter((p) => p.discountPercent > 0);

    if (inStockOnly) items = items.filter((p) => p.inStock);
    if (minPrice !== null && !Number.isNaN(minPrice)) items = items.filter((p) => p.effectivePrice >= minPrice);
    if (maxPrice !== null && !Number.isNaN(maxPrice)) items = items.filter((p) => p.effectivePrice <= maxPrice);
    if (minRating !== null && !Number.isNaN(minRating)) items = items.filter((p) => p.ratingAvg >= minRating);

    if (sort === 'newest') {
      items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    } else if (sort === 'price_asc') {
      items.sort((a, b) => a.effectivePrice - b.effectivePrice);
    } else if (sort === 'price_desc') {
      items.sort((a, b) => b.effectivePrice - a.effectivePrice);
    } else if (sort === 'rating') {
      items.sort((a, b) => b.ratingAvg - a.ratingAvg || b.reviewCount - a.reviewCount);
    } else {
      items.sort(
        (a, b) =>
          Number(a.isDemo) - Number(b.isDemo) ||
          b.soldCount - a.soldCount ||
          Number(b.isFeatured) - Number(a.isFeatured)
      );
    }

    const total = items.length;
    const totalPages = Math.max(1, Math.ceil(total / limit));
    const paginated = items.slice((page - 1) * limit, page * limit);

    res.json({
      products: paginated,
      pagination: { total, page, limit, totalPages },
    });
  } catch (err) {
    console.error('Products list error:', err);
    res.status(500).json({ error: 'Failed to load catalog products.' });
  }
});

storeRouter.get('/products/:slug', (req, res) => {
  try {
    const row = db
      .prepare(
        `SELECT p.*, c.name AS category_name, c.slug AS category_slug
         FROM products p
         LEFT JOIN product_categories c ON c.id = p.category_id
         WHERE p.slug = ? AND p.visibility = 'published'`
      )
      .get(req.params.slug) as any;

    if (!row) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    const product = hydrateProductSummary(row);
    const reviews = db
      .prepare(`SELECT * FROM product_reviews WHERE product_id = ? ORDER BY created_at DESC`)
      .all(row.id);

    const relatedIds = safeJsonParse<string[]>(row.related_product_ids, []);
    const upsellIds = safeJsonParse<string[]>(row.upsell_product_ids, []);
    const crossSellIds = safeJsonParse<string[]>(row.cross_sell_product_ids, []);

    const loadByIds = (ids: string[]) => {
      if (!ids.length) return [];
      const placeholders = ids.map(() => '?').join(',');
      const rRows = db
        .prepare(
          `SELECT p.*, c.name AS category_name, c.slug AS category_slug
           FROM products p LEFT JOIN product_categories c ON c.id = p.category_id
           WHERE p.id IN (${placeholders}) AND p.visibility = 'published'`
        )
        .all(...ids);
      return rRows.map(hydrateProductSummary);
    };

    let relatedProducts = loadByIds(relatedIds);
    if (relatedProducts.length === 0 && row.category_id) {
      const fallbackRelated = db
        .prepare(
          `SELECT p.*, c.name AS category_name, c.slug AS category_slug
           FROM products p LEFT JOIN product_categories c ON c.id = p.category_id
           WHERE p.category_id = ? AND p.id != ? AND p.visibility = 'published' LIMIT 4`
        )
        .all(row.category_id, row.id);
      relatedProducts = fallbackRelated.map(hydrateProductSummary);
    }

    res.json({
      product,
      reviews,
      relatedProducts,
      upsellProducts: loadByIds(upsellIds),
      crossSellProducts: loadByIds(crossSellIds),
    });
  } catch (err) {
    console.error('Product detail error:', err);
    res.status(500).json({ error: 'Failed to load product details.' });
  }
});

storeRouter.post('/products/:id/reviews', authenticateOptional, (req: AuthRequest, res) => {
  try {
    const productId = req.params.id;
    const reviewerName = String(req.body?.reviewerName || req.user?.fullName || '').trim();
    const rating = Math.min(5, Math.max(1, Math.round(Number(req.body?.rating || 5))));
    const title = String(req.body?.title || '').trim();
    const comment = String(req.body?.comment || '').trim();

    if (!reviewerName || !comment) {
      res.status(400).json({ error: 'Name and review comment are required.' });
      return;
    }

    const exists = db.prepare(`SELECT id FROM products WHERE id = ?`).get(productId);
    if (!exists) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }

    db.prepare(
      `INSERT INTO product_reviews (id, product_id, user_id, reviewer_name, rating, title, comment, is_verified)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(newId(), productId, req.user?.id || null, reviewerName, rating, title, comment, req.user ? 1 : 0);

    const stats = db
      .prepare(`SELECT AVG(rating) AS avg_rating, COUNT(*) AS cnt FROM product_reviews WHERE product_id = ?`)
      .get(productId) as { avg_rating: number; cnt: number };

    db.prepare(`UPDATE products SET rating_avg = ?, review_count = ? WHERE id = ?`).run(
      Math.round((stats.avg_rating || 5) * 10) / 10,
      stats.cnt,
      productId
    );

    res.status(201).json({ message: 'Thank you! Your review has been published.' });
  } catch (err) {
    console.error('Review submit error:', err);
    res.status(500).json({ error: 'Unable to submit review.' });
  }
});

storeRouter.post('/coupons/validate', (req, res) => {
  try {
    const code = String(req.body?.code || '');
    const subtotal = Number(req.body?.subtotal || 0);
    const shippingFee = Number(req.body?.shippingFee || 0);
    const customerEmail = String(req.body?.customerEmail || '');
    const items = Array.isArray(req.body?.items) ? req.body.items : [];

    const result = validateCouponForCart({ code, subtotal, shippingFee, customerEmail, items });
    res.json(result);
  } catch (err: any) {
    res.status(400).json({ error: err.message || 'Invalid coupon code.' });
  }
});

// Transactional Checkout + Post-Purchase Customer Account Association + WhatsApp Cloud API Alert
storeRouter.post('/checkout', authenticateOptional, async (req: AuthRequest, res) => {
  try {
    const customerEmail = String(req.body?.customerEmail || req.user?.email || '').trim().toLowerCase();
    const customerPhone = String(req.body?.customerPhone || req.user?.phone || '').trim();
    const customerName = String(req.body?.customerName || req.user?.fullName || '').trim();
    const paymentMethod = String(req.body?.paymentMethod || 'cod').trim();
    const shippingMethodId = String(req.body?.shippingMethodId || '').trim();
    const couponCode = String(req.body?.couponCode || '').trim();
    const customerNotes = String(req.body?.customerNotes || '').trim();
    const source = req.body?.source === 'whatsapp' ? 'whatsapp' : 'web';
    const billingAddress = req.body?.billingAddress || {};
    const shippingAddress = req.body?.shippingAddress || billingAddress;
    const rawItems = Array.isArray(req.body?.items) ? req.body.items : [];

    if (!customerEmail || !customerEmail.includes('@') || !customerPhone || !customerName) {
      res.status(400).json({ error: 'Customer name, valid email address, and phone number are required.' });
      return;
    }
    if (rawItems.length === 0) {
      res.status(400).json({ error: 'Your cart is empty.' });
      return;
    }

    const storeSettings = getStoreSettingsFormatted()!;
    const shippingMethod = (shippingMethodId
      ? db.prepare(`SELECT * FROM shipping_methods WHERE id = ? AND is_active = 1`).get(shippingMethodId)
      : db.prepare(`SELECT * FROM shipping_methods WHERE is_active = 1 ORDER BY base_fee ASC LIMIT 1`).get()) as any;

    if (!shippingMethod) {
      res.status(400).json({ error: 'No active shipping method available.' });
      return;
    }

    let createdOrderId = '';
    let createdOrderNumber = '';
    let associatedUserId = req.user?.id || '';
    let activationPath: string | null = null;
    let finalSubtotal = 0;
    let finalDiscount = 0;
    let finalShippingFee = 0;
    let finalTax = 0;
    let finalGrandTotal = 0;
    const lowStockAlerts: Array<{ title: string; sku: string; remaining: number }> = [];
    const verifiedOrderItems: Array<{
      productId: string;
      variationId: string | null;
      categoryId: string | null;
      title: string;
      variationLabel: string;
      sku: string;
      unitPrice: number;
      quantity: number;
      lineTotal: number;
      imageUrl: string;
      inventoryId: string;
      currentStock: number;
      lowThreshold: number;
    }> = [];

    // Execute atomic ACID checkout transaction
    const executeCheckoutTx = db.transaction(() => {
      for (const reqItem of rawItems) {
        const prod = db.prepare(`SELECT * FROM products WHERE id = ? AND visibility = 'published'`).get(reqItem.productId) as any;
        if (!prod) {
          throw new Error(`One or more items in your cart are no longer available.`);
        }

        const qty = Math.max(1, Math.round(Number(reqItem.quantity || 1)));
        const firstImg = db
          .prepare(`SELECT url FROM product_images WHERE product_id = ? ORDER BY is_featured DESC, sort_order ASC LIMIT 1`)
          .get(prod.id) as { url: string } | undefined;

        if (reqItem.variationId) {
          const variation = db
            .prepare(`SELECT * FROM product_variations WHERE id = ? AND product_id = ? AND is_active = 1`)
            .get(reqItem.variationId, prod.id) as any;
          if (!variation) {
            throw new Error(`Selected option for "${prod.title}" is unavailable.`);
          }
          const inv = db
            .prepare(`SELECT * FROM inventory WHERE variation_id = ?`)
            .get(variation.id) as any;

          const available = inv ? Number(inv.stock_quantity) : Number(variation.stock_quantity);
          if (available < qty) {
            throw new Error(
              `Insufficient stock for "${prod.title}" (${variation.sku}). Only ${available} remaining.`
            );
          }

          const unitPrice =
            variation.sale_price !== null && variation.sale_price !== undefined && Number(variation.sale_price) > 0 && Number(variation.sale_price) < Number(variation.regular_price)
              ? Number(variation.sale_price)
              : Number(variation.regular_price);

          const attrsObj = safeJsonParse<Record<string, string>>(variation.attributes_json, {});
          const variationLabel = Object.entries(attrsObj)
            .map(([k, v]) => `${k}: ${v}`)
            .join(', ');

          verifiedOrderItems.push({
            productId: prod.id,
            variationId: variation.id,
            categoryId: prod.category_id,
            title: prod.title,
            variationLabel,
            sku: variation.sku,
            unitPrice,
            quantity: qty,
            lineTotal: Math.round(unitPrice * qty * 100) / 100,
            imageUrl: variation.image_url || firstImg?.url || '',
            inventoryId: inv.id,
            currentStock: available,
            lowThreshold: Number(inv.low_stock_threshold || 5),
          });
        } else {
          const inv = db
            .prepare(`SELECT * FROM inventory WHERE product_id = ? AND variation_id IS NULL`)
            .get(prod.id) as any;
          if (!inv || Number(inv.stock_quantity) < qty) {
            throw new Error(
              `Insufficient stock for "${prod.title}". Only ${inv ? inv.stock_quantity : 0} remaining.`
            );
          }

          const unitPrice =
            prod.sale_price !== null && prod.sale_price !== undefined && Number(prod.sale_price) > 0 && Number(prod.sale_price) < Number(prod.regular_price)
              ? Number(prod.sale_price)
              : Number(prod.regular_price);

          verifiedOrderItems.push({
            productId: prod.id,
            variationId: null,
            categoryId: prod.category_id,
            title: prod.title,
            variationLabel: '',
            sku: prod.sku,
            unitPrice,
            quantity: qty,
            lineTotal: Math.round(unitPrice * qty * 100) / 100,
            imageUrl: firstImg?.url || '',
            inventoryId: inv.id,
            currentStock: Number(inv.stock_quantity),
            lowThreshold: Number(inv.low_stock_threshold || 5),
          });
        }
      }

      finalSubtotal = Math.round(verifiedOrderItems.reduce((sum, i) => sum + i.lineTotal, 0) * 100) / 100;
      const baseShip = Number(shippingMethod.base_fee || 0);
      const freeThresh = shippingMethod.free_shipping_threshold !== null ? Number(shippingMethod.free_shipping_threshold) : null;
      finalShippingFee = freeThresh !== null && finalSubtotal >= freeThresh ? 0 : baseShip;

      let validatedCoupon: ReturnType<typeof validateCouponForCart> | null = null;
      if (couponCode) {
        validatedCoupon = validateCouponForCart({
          code: couponCode,
          subtotal: finalSubtotal,
          shippingFee: finalShippingFee,
          customerEmail,
          items: verifiedOrderItems.map((i) => ({
            productId: i.productId,
            categoryId: i.categoryId,
            lineTotal: i.lineTotal,
          })),
        });
        if (validatedCoupon.freeShipping) {
          finalDiscount = finalShippingFee;
          finalShippingFee = 0;
        } else {
          finalDiscount = validatedCoupon.discountAmount;
        }
      }

      const taxableAmount = Math.max(0, finalSubtotal - (validatedCoupon?.freeShipping ? 0 : finalDiscount));
      finalTax = Math.round(((taxableAmount * Number(storeSettings.taxRatePercent || 0)) / 100) * 100) / 100;
      finalGrandTotal =
        Math.round(
          (taxableAmount + finalShippingFee + finalTax) * 100
        ) / 100;

      // Associate or auto-provision customer account (Journey Step 4 & 5)
      if (!associatedUserId) {
        const existingUser = db
          .prepare(`SELECT id, status, password_hash FROM users WHERE lower(email) = ?`)
          .get(customerEmail) as { id: string; status: string; password_hash: string | null } | undefined;

        if (existingUser) {
          associatedUserId = existingUser.id;
          if (existingUser.status === 'pending_activation' || !existingUser.password_hash) {
            const { rawToken, tokenHash } = generateOpaqueToken();
            const exp = new Date(Date.now() + 72 * 3600 * 1000).toISOString();
            db.prepare(`UPDATE users SET activation_token_hash = ?, activation_expires_at = ? WHERE id = ?`).run(
              tokenHash,
              exp,
              existingUser.id
            );
            activationPath = `/activate-account?token=${rawToken}&email=${encodeURIComponent(customerEmail)}`;
          }
        } else {
          const customerRole = db.prepare(`SELECT id FROM roles WHERE slug = 'customer'`).get() as { id: string };
          associatedUserId = newId();
          const { rawToken, tokenHash } = generateOpaqueToken();
          const exp = new Date(Date.now() + 72 * 3600 * 1000).toISOString();

          db.prepare(
            `INSERT INTO users (id, email, password_hash, phone, role_id, status, activation_token_hash, activation_expires_at)
             VALUES (?, ?, NULL, ?, ?, 'pending_activation', ?, ?)`
          ).run(associatedUserId, customerEmail, customerPhone, customerRole.id, tokenHash, exp);

          db.prepare(
            `INSERT INTO user_profiles (id, user_id, full_name, default_billing_address, default_shipping_address, total_spent, orders_count)
             VALUES (?, ?, ?, ?, ?, 0, 0)`
          ).run(
            newId(),
            associatedUserId,
            customerName,
            JSON.stringify(billingAddress),
            JSON.stringify(shippingAddress)
          );

          activationPath = `/activate-account?token=${rawToken}&email=${encodeURIComponent(customerEmail)}`;
        }
      }

      createdOrderId = newId();
      createdOrderNumber = generateOrderNumber();

      const initialOrderStatus =
        paymentMethod === 'cod' || paymentMethod === 'bank_transfer' ? 'confirmed' : 'pending_payment';

      db.prepare(
        `INSERT INTO orders (
          id, order_number, user_id, customer_email, customer_phone, customer_name,
          status, payment_status, payment_method, subtotal, discount_total, coupon_code,
          shipping_method_id, shipping_method_name, shipping_fee, tax_amount, grand_total,
          currency, billing_address, shipping_address, customer_notes, source
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      ).run(
        createdOrderId,
        createdOrderNumber,
        associatedUserId || null,
        customerEmail,
        customerPhone,
        customerName,
        initialOrderStatus,
        paymentMethod,
        finalSubtotal,
        finalDiscount,
        validatedCoupon ? validatedCoupon.code : null,
        shippingMethod.id,
        shippingMethod.name,
        finalShippingFee,
        finalTax,
        finalGrandTotal,
        storeSettings.currencyCode,
        JSON.stringify(billingAddress),
        JSON.stringify(shippingAddress),
        customerNotes,
        source
      );

      const insertOrderItem = db.prepare(
        `INSERT INTO order_items (id, order_id, product_id, variation_id, product_title, variation_label, sku, unit_price, quantity, line_total, image_url)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      );
      const updateInventory = db.prepare(
        `UPDATE inventory SET stock_quantity = ?, updated_at = datetime('now') WHERE id = ?`
      );
      const insertInvTx = db.prepare(
        `INSERT INTO inventory_transactions (id, inventory_id, order_id, actor_user_id, change_amount, previous_quantity, new_quantity, reason, notes)
         VALUES (?, ?, ?, ?, ?, ?, ?, 'order_placed', ?)`
      );

      for (const item of verifiedOrderItems) {
        insertOrderItem.run(
          newId(),
          createdOrderId,
          item.productId,
          item.variationId,
          item.title,
          item.variationLabel,
          item.sku,
          item.unitPrice,
          item.quantity,
          item.lineTotal,
          item.imageUrl
        );

        const nextStock = item.currentStock - item.quantity;
        updateInventory.run(nextStock, item.inventoryId);
        if (item.variationId) {
          db.prepare(`UPDATE product_variations SET stock_quantity = ? WHERE id = ?`).run(nextStock, item.variationId);
        }
        db.prepare(`UPDATE products SET sold_count = sold_count + ? WHERE id = ?`).run(item.quantity, item.productId);

        insertInvTx.run(
          newId(),
          item.inventoryId,
          createdOrderId,
          associatedUserId || null,
          -item.quantity,
          item.currentStock,
          nextStock,
          `Order ${createdOrderNumber}`
        );

        if (nextStock <= item.lowThreshold) {
          lowStockAlerts.push({ title: item.title, sku: item.sku, remaining: nextStock });
        }
      }

      if (validatedCoupon) {
        db.prepare(`UPDATE coupons SET used_count = used_count + 1 WHERE id = ?`).run(validatedCoupon.couponId);
        db.prepare(
          `INSERT INTO coupon_usage (id, coupon_id, order_id, user_id, customer_email, discount_applied)
           VALUES (?, ?, ?, ?, ?, ?)`
        ).run(newId(), validatedCoupon.couponId, createdOrderId, associatedUserId || null, customerEmail, finalDiscount);
      }

      // Initialize estimated delivery window on shipments record
      const estDate = new Date(Date.now() + Number(shippingMethod.estimated_days_max || 5) * 86400 * 1000).toISOString();
      db.prepare(
        `INSERT INTO shipments (id, order_id, shipping_provider, tracking_number, estimated_delivery_date, status)
         VALUES (?, ?, ?, '', ?, 'preparing')`
      ).run(newId(), createdOrderId, shippingMethod.name, estDate);

      db.prepare(
        `INSERT INTO order_status_history (id, order_id, status, note, is_customer_visible, changed_by)
         VALUES (?, ?, ?, ?, 1, ?)`
      ).run(
        newId(),
        createdOrderId,
        initialOrderStatus,
        initialOrderStatus === 'confirmed'
          ? `Order confirmed via ${paymentMethod.toUpperCase()}. Preparing fulfillment.`
          : `Order created — awaiting hosted ${paymentMethod.toUpperCase()} payment verification.`,
        associatedUserId || null
      );

      if (associatedUserId) {
        db.prepare(
          `UPDATE user_profiles
           SET total_spent = total_spent + ?, orders_count = orders_count + 1, updated_at = datetime('now')
           WHERE user_id = ?`
        ).run(finalGrandTotal, associatedUserId);
      }
    });

    executeCheckoutTx();

    // Initiate multi-gateway payment session outside SQLite sync lock
    const paymentSession = await initiateGatewayPayment({
      orderId: createdOrderId,
      orderNumber: createdOrderNumber,
      gatewayCode: paymentMethod,
      amount: finalGrandTotal,
      currency: storeSettings.currencyCode,
      customerEmail,
    });

    // Automated Admin WhatsApp Business Cloud API Order Notification
    const whatsappResult = await dispatchWhatsAppAdminOrderAlert({
      orderNumber: createdOrderNumber,
      customerName,
      customerPhone,
      items: verifiedOrderItems.map((i) => ({
        title: i.title,
        variationLabel: i.variationLabel,
        quantity: i.quantity,
      })),
      grandTotal: finalGrandTotal,
      currencySymbol: storeSettings.currencySymbol,
      paymentMethod,
    });

    // Admin & Customer Notifications
    await dispatchNotification({
      audience: 'admin',
      type: 'new_order',
      title: `New Order ${createdOrderNumber} — ${storeSettings.currencySymbol}${finalGrandTotal.toFixed(2)}`,
      body: `${customerName} placed an order via ${paymentMethod.toUpperCase()}. WhatsApp Cloud API: ${whatsappResult.status}.`,
      linkUrl: `/admin/orders`,
    });

    await dispatchNotification({
      recipientUserId: associatedUserId || null,
      audience: 'customer',
      type: 'order_confirmed',
      title: `Order Received — ${createdOrderNumber}`,
      body: activationPath
        ? `Thank you for your purchase! Activate your customer portal account securely: ${activationPath}`
        : `Thank you ${customerName}! Track your order ${createdOrderNumber} live in your Customer Portal.`,
      linkUrl: `/account/orders/${createdOrderNumber}`,
      customerEmail,
    });

    for (const alert of lowStockAlerts) {
      await dispatchNotification({
        audience: 'admin',
        type: 'low_stock',
        title: `Low Stock Alert — ${alert.sku}`,
        body: `${alert.title} (${alert.sku}) now has ${alert.remaining} units left in stock.`,
        linkUrl: '/admin/inventory',
      });
    }

    res.status(201).json({
      orderId: createdOrderId,
      orderNumber: createdOrderNumber,
      grandTotal: finalGrandTotal,
      paymentSession,
      activationLink: activationPath,
      whatsappAdminAlert: whatsappResult,
    });
  } catch (err: any) {
    console.error('Checkout error:', err);
    res.status(400).json({ error: err.message || 'Unable to process checkout.' });
  }
});

// Hosted Tokenized Payment Session Inspector & Server-Verified Callback
storeRouter.get('/payments/:paymentId', (req, res) => {
  const row = db
    .prepare(
      `SELECT p.*, o.order_number, o.customer_name, o.customer_email, g.display_name AS gateway_name
       FROM payments p
       JOIN orders o ON o.id = p.order_id
       LEFT JOIN payment_gateway_settings g ON g.gateway_code = p.gateway_code
       WHERE p.id = ?`
    )
    .get(req.params.paymentId) as any;

  if (!row) {
    res.status(404).json({ error: 'Payment session not found.' });
    return;
  }

  res.json({
    id: row.id,
    orderId: row.order_id,
    orderNumber: row.order_number,
    customerName: row.customer_name,
    customerEmail: row.customer_email,
    gatewayCode: row.gateway_code,
    gatewayName: row.gateway_name || row.gateway_code.toUpperCase(),
    amount: Number(row.amount),
    currency: row.currency,
    status: row.status,
    mode: row.mode,
  });
});

storeRouter.post('/webhooks/payment/:gateway', async (req, res) => {
  try {
    const paymentId = String(req.body?.paymentId || '');
    const outcome = req.body?.outcome === 'failed' ? 'failed' : 'captured';
    const signature = String(req.body?.signature || '');
    const providerTokenRef = String(req.body?.providerTokenRef || `${req.params.gateway.toUpperCase()}_VERIFIED_${Date.now()}`);

    const payment = db.prepare(`SELECT * FROM payments WHERE id = ?`).get(paymentId) as any;
    if (!payment) {
      res.status(404).json({ error: 'Payment record not found.' });
      return;
    }

    // Verify server-issued HMAC signature
    if (!verifyPaymentCallbackSignature(payment.id, payment.order_id, 'captured', signature) && outcome === 'captured') {
      res.status(403).json({ error: 'Invalid payment webhook signature.' });
      return;
    }

    const order = db.prepare(`SELECT * FROM orders WHERE id = ?`).get(payment.order_id) as any;
    if (!order) {
      res.status(404).json({ error: 'Associated order not found.' });
      return;
    }

    const tx = db.transaction(() => {
      db.prepare(
        `UPDATE payments
         SET status = ?, provider_transaction_id = ?, webhook_verified = 1, updated_at = datetime('now')
         WHERE id = ?`
      ).run(outcome, providerTokenRef, payment.id);

      if (outcome === 'captured') {
        const nextStatus = order.status === 'pending_payment' ? 'confirmed' : order.status;
        db.prepare(
          `UPDATE orders SET payment_status = 'paid', status = ?, updated_at = datetime('now') WHERE id = ?`
        ).run(nextStatus, order.id);

        db.prepare(
          `INSERT INTO order_status_history (id, order_id, status, note, is_customer_visible)
           VALUES (?, ?, 'confirmed', ?, 1)`
        ).run(
          newId(),
          order.id,
          `Payment verified via ${payment.gateway_code.toUpperCase()} callback (${providerTokenRef}).`
        );
      } else {
        db.prepare(
          `UPDATE orders SET payment_status = 'failed', updated_at = datetime('now') WHERE id = ?`
        ).run(order.id);
        db.prepare(
          `INSERT INTO order_status_history (id, order_id, status, note, is_customer_visible)
           VALUES (?, ?, 'pending_payment', 'Hosted payment authorization failed or was declined.', 1)`
        ).run(newId(), order.id);
      }
    });
    tx();

    await dispatchNotification({
      audience: 'admin',
      type: outcome === 'captured' ? 'payment_confirmed' : 'payment_failed',
      title:
        outcome === 'captured'
          ? `Payment Confirmed — ${order.order_number}`
          : `Payment Failed — ${order.order_number}`,
      body: `Gateway ${payment.gateway_code.toUpperCase()} reported ${outcome} (${providerTokenRef}).`,
      linkUrl: '/admin/orders',
    });

    if (order.user_id) {
      await dispatchNotification({
        recipientUserId: order.user_id,
        audience: 'customer',
        type: outcome === 'captured' ? 'payment_confirmed' : 'payment_failed',
        title:
          outcome === 'captured'
            ? `Payment Confirmed for ${order.order_number}`
            : `Payment Issue on ${order.order_number}`,
        body:
          outcome === 'captured'
            ? `Your payment of $${Number(order.grand_total).toFixed(2)} has been verified and fulfillment is underway.`
            : `Your payment attempt did not complete. Please retry or contact support.`,
        linkUrl: `/account/orders/${order.order_number}`,
        customerEmail: order.customer_email,
      });
    }

    res.json({ status: outcome, orderNumber: order.order_number });
  } catch (err) {
    console.error('Payment callback error:', err);
    res.status(500).json({ error: 'Webhook processing failed.' });
  }
});

// Public / Confirmation Order Tracking Timeline Lookup
storeRouter.get('/orders/track/:orderNumber', (req, res) => {
  const orderNumber = String(req.params.orderNumber || '').trim().toUpperCase();
  const order = db.prepare(`SELECT * FROM orders WHERE upper(order_number) = ?`).get(orderNumber) as any;

  if (!order) {
    res.status(404).json({ error: 'No order found matching that order number.' });
    return;
  }

  const items = db.prepare(`SELECT * FROM order_items WHERE order_id = ?`).all(order.id);
  const timeline = db
    .prepare(
      `SELECT id, status, note, created_at FROM order_status_history
       WHERE order_id = ? AND is_customer_visible = 1
       ORDER BY created_at ASC`
    )
    .all(order.id);
  const shipment = db.prepare(`SELECT * FROM shipments WHERE order_id = ?`).get(order.id) as any;
  const trackingEvents = shipment
    ? db.prepare(`SELECT * FROM tracking_events WHERE shipment_id = ? ORDER BY event_timestamp DESC`).all(shipment.id)
    : [];

  let remainingDays: number | null = null;
  if (shipment?.estimated_delivery_date && order.status !== 'delivered' && order.status !== 'cancelled' && order.status !== 'refunded') {
    const diffMs = new Date(shipment.estimated_delivery_date).getTime() - Date.now();
    remainingDays = Math.max(0, Math.ceil(diffMs / (86400 * 1000)));
  }

  res.json({
    order: {
      id: order.id,
      orderNumber: order.order_number,
      customerName: order.customer_name,
      customerEmail: order.customer_email,
      customerPhone: order.customer_phone,
      status: order.status,
      paymentStatus: order.payment_status,
      paymentMethod: order.payment_method,
      subtotal: Number(order.subtotal),
      discountTotal: Number(order.discount_total),
      couponCode: order.coupon_code,
      shippingMethodName: order.shipping_method_name,
      shippingFee: Number(order.shipping_fee),
      taxAmount: Number(order.tax_amount),
      grandTotal: Number(order.grand_total),
      currency: order.currency,
      billingAddress: safeJsonParse(order.billing_address, {}),
      shippingAddress: safeJsonParse(order.shipping_address, {}),
      createdAt: order.created_at,
      updatedAt: order.updated_at,
    },
    items,
    timeline,
    shipment: shipment
      ? {
          shippingProvider: shipment.shipping_provider,
          trackingNumber: shipment.tracking_number,
          trackingUrl: shipment.tracking_url,
          dispatchedAt: shipment.dispatched_at,
          estimatedDeliveryDate: shipment.estimated_delivery_date,
          deliveredAt: shipment.delivered_at,
          remainingDays,
        }
      : null,
    trackingEvents,
  });
});

// Public Blog Posts & Static CMS Pages
storeRouter.get('/posts', (req, res) => {
  const search = String(req.query.search || '').trim().toLowerCase();
  const category = String(req.query.category || '').trim();
  const tag = String(req.query.tag || '').trim();

  // Publish scheduled posts automatically
  db.prepare(
    `UPDATE posts SET status = 'published'
     WHERE status = 'scheduled' AND published_at IS NOT NULL AND datetime(published_at) <= datetime('now')`
  ).run();

  let posts = db
    .prepare(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM posts p
       LEFT JOIN post_categories c ON c.id = p.category_id
       WHERE p.status = 'published'
       ORDER BY COALESCE(p.published_at, p.created_at) DESC`
    )
    .all() as any[];

  if (search) {
    posts = posts.filter(
      (p) =>
        p.title.toLowerCase().includes(search) ||
        p.excerpt.toLowerCase().includes(search) ||
        p.content_html.toLowerCase().includes(search)
    );
  }
  if (category) {
    posts = posts.filter((p) => p.category_slug === category);
  }
  if (tag) {
    posts = posts.filter((p) => safeJsonParse<string[]>(p.tags_json, []).some((t) => t.toLowerCase() === tag.toLowerCase()));
  }

  const categories = db.prepare(`SELECT * FROM post_categories ORDER BY name ASC`).all();
  res.json({
    posts: posts.map((p) => ({
      ...p,
      tags: safeJsonParse<string[]>(p.tags_json, []),
    })),
    categories,
  });
});

storeRouter.get('/posts/:slug', (req, res) => {
  const post = db
    .prepare(
      `SELECT p.*, c.name AS category_name, c.slug AS category_slug
       FROM posts p
       LEFT JOIN post_categories c ON c.id = p.category_id
       WHERE p.slug = ? AND p.status = 'published'`
    )
    .get(req.params.slug) as any;

  if (!post) {
    res.status(404).json({ error: 'Article not found.' });
    return;
  }

  db.prepare(`UPDATE posts SET view_count = view_count + 1 WHERE id = ?`).run(post.id);

  const related = db
    .prepare(
      `SELECT id, title, slug, excerpt, featured_image_url, author_name, published_at, created_at
       FROM posts WHERE status = 'published' AND id != ? LIMIT 3`
    )
    .all(post.id);

  res.json({
    post: {
      ...post,
      tags: safeJsonParse<string[]>(post.tags_json, []),
      socialMeta: safeJsonParse<Record<string, string>>(post.social_meta_json, {}),
    },
    relatedPosts: related,
  });
});

storeRouter.get('/pages/:slug', (req, res) => {
  const page = db
    .prepare(`SELECT * FROM pages WHERE slug = ? AND status = 'published'`)
    .get(req.params.slug);
  if (!page) {
    res.status(404).json({ error: 'Page not found.' });
    return;
  }
  res.json({ page });
});

storeRouter.post('/newsletter', (req, res) => {
  const email = String(req.body?.email || '').trim().toLowerCase();
  if (!email || !email.includes('@')) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  db.prepare(`INSERT OR IGNORE INTO newsletter_subscribers (id, email) VALUES (?, ?)`).run(newId(), email);
  res.json({ message: 'You are subscribed to the Original Maal Dispatch.' });
});

// Public / Contact Page Support Inquiry Submission
storeRouter.post('/tickets', authenticateOptional, upload.single('attachment'), async (req: AuthRequest, res) => {
  try {
    const customerName = String(req.body?.customerName || req.user?.fullName || '').trim();
    const customerEmail = String(req.body?.customerEmail || req.user?.email || '').trim().toLowerCase();
    const category = String(req.body?.category || 'general').trim();
    const orderNumber = String(req.body?.orderNumber || '').trim().toUpperCase();
    const subject = String(req.body?.subject || '').trim();
    const message = String(req.body?.message || '').trim();

    if (!customerName || !customerEmail || !subject || !message) {
      res.status(400).json({ error: 'Name, email, subject, and message are required.' });
      return;
    }

    const attachments: Array<{ name: string; url: string }> = [];
    if (req.file) {
      const uploaded = await uploadBufferToStorage(req.file.originalname, req.file.buffer, req.file.mimetype);
      attachments.push({ name: req.file.originalname, url: uploaded.fileUrl });
    }

    let matchedOrderId: string | null = null;
    if (orderNumber) {
      const ord = db.prepare(`SELECT id FROM orders WHERE upper(order_number) = ?`).get(orderNumber) as { id: string } | undefined;
      matchedOrderId = ord?.id || null;
    }

    const ticketId = newId();
    const ticketNumber = generateTicketNumber();

    db.prepare(
      `INSERT INTO customer_tickets (id, ticket_number, user_id, customer_email, customer_name, order_id, order_number, category, subject, status, priority)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', 'normal')`
    ).run(
      ticketId,
      ticketNumber,
      req.user?.id || null,
      customerEmail,
      customerName,
      matchedOrderId,
      orderNumber,
      category,
      subject
    );

    db.prepare(
      `INSERT INTO ticket_messages (id, ticket_id, sender_user_id, sender_role, sender_name, message, attachments_json)
       VALUES (?, ?, ?, 'customer', ?, ?, ?)`
    ).run(newId(), ticketId, req.user?.id || null, customerName, message, JSON.stringify(attachments));

    await dispatchNotification({
      audience: 'admin',
      type: 'new_ticket',
      title: `New Support Query ${ticketNumber}`,
      body: `${customerName}: "${subject}"`,
      linkUrl: '/admin/support',
    });

    res.status(201).json({ ticketId, ticketNumber });
  } catch (err) {
    console.error('Public ticket error:', err);
    res.status(500).json({ error: 'Unable to submit support query.' });
  }
});
