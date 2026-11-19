import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { db, initializeDatabaseSchema, uploadsDir } from './server/db/database.ts';
import { seedInitialDatabase } from './server/db/seed.ts';
import { flushOutboxToSupabase, syncDatabaseWithSupabaseOnStartup } from './server/db/supabaseSync.ts';
import { adminRouter } from './server/routes/admin.ts';
import { authRouter } from './server/routes/auth.ts';
import { customerRouter } from './server/routes/customer.ts';
import { storeRouter } from './server/routes/store.ts';
import { createRateLimiter } from './server/utils/security.ts';

async function bootstrapServer() {
  initializeDatabaseSchema();

  // Start Supabase PostgreSQL hydration/sync asynchronously so Cloud Run PORT=3000
  // binds immediately within milliseconds and passes container startup health checks,
  // while all DB-backed routes await dbReady before serving queries.
  const dbReady = syncDatabaseWithSupabaseOnStartup(() => {
    seedInitialDatabase();
  }).catch((err) => {
    console.error('Database startup sync fallback:', err);
    try {
      seedInitialDatabase();
    } catch (seedErr) {
      console.error('Fallback seed warning:', seedErr);
    }
  });

  const app = express();
  const PORT = Number(process.env.PORT || 3000);

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true }));

  // Instant readiness probe endpoint for Cloud Run health checks
  app.get('/healthz', (_req, res) => {
    res.status(200).json({ status: 'ok' });
  });

  // Serve generated studio photography & uploaded media reliably in both dev and production
  app.use('/src/assets/images', express.static(path.join(process.cwd(), 'src/assets/images')));
  app.use('/uploads', express.static(uploadsDir));
  app.get('/uploads/:fileName', async (req, res, next) => {
    try {
      await dbReady;
      const safeName = path.basename(req.params.fileName || '');
      if (!safeName) return next();
      const row = db
        .prepare(`SELECT mime_type, data_base64 FROM media_blobs WHERE file_name = ? LIMIT 1`)
        .get(safeName) as { mime_type: string; data_base64: string } | undefined;
      if (!row) return next();
      const buf = Buffer.from(row.data_base64, 'base64');
      try {
        fs.writeFileSync(path.join(uploadsDir, safeName), buf);
      } catch {
        // Non-fatal if read-only fs
      }
      res.setHeader('Content-Type', row.mime_type || 'application/octet-stream');
      res.setHeader('Cache-Control', 'public, max-age=31536000');
      res.send(buf);
    } catch {
      next();
    }
  });

  // Dynamic SEO: robots.txt & XML Sitemap connected directly to live database records
  app.get('/robots.txt', async (_req, res) => {
    await dbReady;
    const row = db.prepare(`SELECT robots_txt FROM store_settings WHERE id = 1`).get() as { robots_txt: string } | undefined;
    const baseUrl = (process.env.APP_URL || 'http://localhost:3000').replace(/\/$/, '');
    const content =
      row?.robots_txt ||
      `User-agent: *\nAllow: /\nDisallow: /admin/\nDisallow: /account/\nSitemap: ${baseUrl}/sitemap.xml`;
    res.type('text/plain').send(content);
  });

  app.get('/sitemap.xml', async (req, res) => {
    await dbReady;
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const products = db.prepare(`SELECT slug, updated_at FROM products WHERE visibility = 'published'`).all() as any[];
    const posts = db.prepare(`SELECT slug, updated_at FROM posts WHERE status = 'published'`).all() as any[];
    const pages = db.prepare(`SELECT slug, updated_at FROM pages WHERE status = 'published'`).all() as any[];
    const categories = db.prepare(`SELECT slug FROM product_categories WHERE is_active = 1`).all() as any[];

    const urls: string[] = [
      `<url><loc>${baseUrl}/</loc><changefreq>daily</changefreq><priority>1.0</priority></url>`,
      `<url><loc>${baseUrl}/shop</loc><changefreq>daily</changefreq><priority>0.9</priority></url>`,
      `<url><loc>${baseUrl}/blog</loc><changefreq>daily</changefreq><priority>0.8</priority></url>`,
    ];

    for (const c of categories) {
      urls.push(`<url><loc>${baseUrl}/category/${c.slug}</loc><changefreq>weekly</changefreq><priority>0.8</priority></url>`);
    }
    for (const p of products) {
      urls.push(`<url><loc>${baseUrl}/product/${p.slug}</loc><changefreq>weekly</changefreq><priority>0.9</priority></url>`);
    }
    for (const post of posts) {
      urls.push(`<url><loc>${baseUrl}/blog/${post.slug}</loc><changefreq>monthly</changefreq><priority>0.7</priority></url>`);
    }
    for (const page of pages) {
      urls.push(`<url><loc>${baseUrl}/page/${page.slug}</loc><changefreq>monthly</changefreq><priority>0.6</priority></url>`);
    }

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>`;
    res.type('application/xml').send(xml);
  });

  // Ensure DB hydration/seeding is complete before handling any API request,
  // and flush write-through outbox to Supabase PostgreSQL on response finish.
  app.use('/api', async (_req, res, next) => {
    await dbReady;
    res.on('finish', () => {
      void flushOutboxToSupabase();
    });
    next();
  });

  // Rate-limited REST API Modules
  app.use('/api/auth', createRateLimiter(60, 60_000), authRouter);
  app.use('/api/store', createRateLimiter(300, 60_000), storeRouter);
  app.use('/api/customer', createRateLimiter(180, 60_000), customerRouter);
  app.use('/api/admin', createRateLimiter(300, 60_000), adminRouter);

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Original Maal full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

bootstrapServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
