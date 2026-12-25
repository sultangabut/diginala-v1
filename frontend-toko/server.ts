import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import compression from 'compression';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { APP_BUILD_DIR, HOST, IS_PRODUCTION, PORTS, ROOT_DIR } from '../backend/config.ts';
import { closeDb, getDb, startDbMaintenance } from '../backend/db.ts';
import { createApiRouter, flushProductViews, getCatalogProductByPath, getPublicCatalogSnapshot, getSiteSeoSettings, startViewsFlush, stopViewsFlush } from '../backend/routes.ts';
import { corsMiddleware } from '../backend/security.ts';
import { ensureStorageDirectories } from '../backend/storage.ts';
import { buildRobotsTxt, injectSeoIntoHtml, normalizeOrigin } from './src/lib/seo.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MISSING_ASSET_EXT_RE = /\.(?:js|mjs|cjs|css|map|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|eot|json|xml|txt)$/i;

function resolveRequestOrigin(req: Request): string {
  const configured = normalizeOrigin(process.env.SITE_URL || process.env.PUBLIC_SITE_URL);
  if (configured && /^https?:\/\//i.test(configured)) return configured;

  const forwardedProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  const protocol = forwardedProto === 'https' || forwardedProto === 'http' ? forwardedProto : req.protocol || 'http';
  const forwardedHost = String(req.headers['x-forwarded-host'] || '').split(',')[0].trim();
  const rawHost = forwardedHost || req.get('host') || `localhost:${PORTS.toko}`;
  const safeHost = rawHost.replace(/[^a-zA-Z0-9.:[\]-]/g, '') || `localhost:${PORTS.toko}`;
  return `${protocol}://${safeHost}`;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseOriginalUrl(rawUrl: string): { pathname: string; search: string } {
  const qIdx = rawUrl.indexOf('?');
  const rawPath = qIdx >= 0 ? rawUrl.slice(0, qIdx) : rawUrl;
  const search = qIdx >= 0 ? rawUrl.slice(qIdx) : '';
  return { pathname: `/${rawPath.replace(/^\/+/, '')}`, search };
}

function buildLiveSitemapXml(origin: string): string {
  const { categories, products } = getPublicCatalogSnapshot();
  const today = new Date().toISOString().slice(0, 10);
  const urls: Array<{ loc: string; lastmod: string; changefreq: string; priority: string }> = [
    { loc: `${origin}/`, lastmod: today, changefreq: 'daily', priority: '1.0' },
    { loc: `${origin}/categories`, lastmod: today, changefreq: 'weekly', priority: '0.9' },
    { loc: `${origin}/products`, lastmod: today, changefreq: 'daily', priority: '0.9' },
  ];
  for (const cat of categories) {
    urls.push({ loc: `${origin}/categories/${cat.slug}`, lastmod: today, changefreq: 'weekly', priority: '0.8' });
    for (const child of cat.children) {
      urls.push({ loc: `${origin}/categories/${cat.slug}/${child.slug}`, lastmod: today, changefreq: 'weekly', priority: '0.7' });
    }
  }
  for (const p of products) {
    const mod = (p.updatedAt || p.createdAt || today).slice(0, 10);
    urls.push({ loc: `${origin}/${p.categorySlug}/${p.slug}`, lastmod: mod, changefreq: 'weekly', priority: '0.9' });
  }
  const body = urls
    .map(
      (u) => `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <lastmod>${escapeXml(u.lastmod)}</lastmod>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`,
    )
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</urlset>\n`;
}

function buildLiveLlmsTxt(origin: string, full: boolean): string {
  const { categories, products } = getPublicCatalogSnapshot();
  const lines = [
    '# Diginala — Toko Produk Digital',
    '',
    '> Katalog produk digital pilihan di Diginala dengan akses instan dan pembayaran QRIS aman.',
    '',
    `- URL Utama: ${origin}/`,
    `- Sitemap: ${origin}/sitemap.xml`,
    `- Total Kategori: ${categories.length}`,
    `- Total Produk Aktif: ${products.length}`,
    '',
    '## Kategori',
    ...categories.map((c) => `- [${c.name}](${origin}/categories/${c.slug})${c.description ? `: ${c.description}` : ''}`),
    '',
    '## Produk',
    ...products.map((p) =>
      full
        ? `### ${p.name}\n- URL: ${origin}/${p.categorySlug}/${p.slug}\n- Kategori: ${p.categoryName} > ${p.subcategoryName}\n- Harga: Rp${p.price.toLocaleString('id-ID')}\n- Format: ${p.formatLabel}\n- Deskripsi: ${p.description}\n`
        : `- [${p.name}](${origin}/${p.categorySlug}/${p.slug}) — Rp${p.price.toLocaleString('id-ID')} (${p.categoryName})`,
    ),
  ];
  return lines.join('\n') + '\n';
}

function applyOgMeta(
  html: string,
  meta: { image: string; alt: string; width: number; height: number },
): string {
  return html
    .replace(/<meta\s+property="og:image"\s+content="[^"]*"\s*\/?>/i, () => `<meta property="og:image" content="${escapeHtml(meta.image)}" />`)
    .replace(/<meta\s+property="og:image:alt"\s+content="[^"]*"\s*\/?>/i, () => `<meta property="og:image:alt" content="${escapeHtml(meta.alt)}" />`)
    .replace(/<meta\s+property="og:image:width"\s+content="[^"]*"\s*\/?>/i, () => `<meta property="og:image:width" content="${meta.width}" />`)
    .replace(/<meta\s+property="og:image:height"\s+content="[^"]*"\s*\/?>/i, () => `<meta property="og:image:height" content="${meta.height}" />`)
    .replace(/<meta\s+name="twitter:image"\s+content="[^"]*"\s*\/?>/i, () => `<meta name="twitter:image" content="${escapeHtml(meta.image)}" />`)
    .replace(/<meta\s+name="twitter:image:alt"\s+content="[^"]*"\s*\/?>/i, () => `<meta name="twitter:image:alt" content="${escapeHtml(meta.alt)}" />`);
}

function injectLiveSeo(html: string, pathname: string, origin: string): { html: string; status?: number } {
  const siteSeo = getSiteSeoSettings();
  const defaultImage = `${origin}${siteSeo.ogImageUrl}`;
  const runtimeMetaTags = [
    `<meta name="diginala-og-image" content="${escapeHtml(defaultImage)}" />`,
    `<meta name="diginala-og-alt" content="${escapeHtml(siteSeo.ogImageAlt)}" />`,
    `<meta name="diginala-og-width" content="${siteSeo.ogImageWidth}" />`,
    `<meta name="diginala-og-height" content="${siteSeo.ogImageHeight}" />`,
    ...(siteSeo.siteTitle ? [`<meta name="diginala-site-title" content="${escapeHtml(siteSeo.siteTitle)}" />`] : []),
    ...(siteSeo.siteDescription ? [`<meta name="diginala-site-description" content="${escapeHtml(siteSeo.siteDescription)}" />`] : []),
  ].join('\n    ');

  let updated = html.replace('</head>', () => `    ${runtimeMetaTags}\n  </head>`);
  const segments = pathname.split('/').filter(Boolean);

  // Home page: apply CMS default OG cover & optional custom title/description
  if (segments.length === 0) {
    if (siteSeo.siteTitle) {
      const fullTitle = siteSeo.siteTitle.includes('Diginala') ? siteSeo.siteTitle : `${siteSeo.siteTitle} — Diginala`;
      updated = updated
        .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(fullTitle)}</title>`)
        .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, () => `<meta property="og:title" content="${escapeHtml(fullTitle)}" />`)
        .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, () => `<meta name="twitter:title" content="${escapeHtml(fullTitle)}" />`);
    }
    if (siteSeo.siteDescription) {
      updated = updated
        .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, () => `<meta name="description" content="${escapeHtml(siteSeo.siteDescription)}" />`)
        .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, () => `<meta property="og:description" content="${escapeHtml(siteSeo.siteDescription)}" />`)
        .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, () => `<meta name="twitter:description" content="${escapeHtml(siteSeo.siteDescription)}" />`);
    }
    updated = applyOgMeta(updated, {
      image: defaultImage,
      alt: siteSeo.ogImageAlt,
      width: siteSeo.ogImageWidth,
      height: siteSeo.ogImageHeight,
    });
    return { html: updated };
  }

  // Category page: use first active product cover in category if available, else CMS default OG cover
  if (segments[0] === 'categories' && segments.length >= 2) {
    const { categories, products } = getPublicCatalogSnapshot();
    const catSlug = segments[1];
    const subSlug = segments[2];
    const matchedCat = categories.find((c) => c.slug === catSlug);
    const matchedSub = subSlug ? matchedCat?.children.find((s) => s.slug === subSlug) : undefined;
    const sampleProduct = products.find((p) =>
      subSlug
        ? p.categorySlug === catSlug && p.subcategorySlug === subSlug && Boolean(p.coverUrl)
        : p.categorySlug === catSlug && Boolean(p.coverUrl),
    );
    const catLabel = matchedSub?.name || matchedCat?.name;
    if (sampleProduct?.coverUrl && catLabel) {
      updated = applyOgMeta(updated, {
        image: `${origin}${sampleProduct.coverUrl}`,
        alt: `Kategori ${catLabel} — Diginala`,
        width: 1200,
        height: 1200,
      });
      return { html: updated };
    }
    updated = applyOgMeta(updated, {
      image: defaultImage,
      alt: catLabel ? `Kategori ${catLabel} — Diginala` : siteSeo.ogImageAlt,
      width: siteSeo.ogImageWidth,
      height: siteSeo.ogImageHeight,
    });
    return { html: updated };
  }

  // Product detail page: dynamic product cover + title/desc/twitter/JSON-LD
  if (segments.length === 2 && segments[0] !== 'categories' && segments[0] !== 'payment') {
    const matched = getCatalogProductByPath(segments[0], segments[1]);
    if (matched) {
      const title = `${matched.name} — Diginala`;
      const desc = (matched.description || `Beli ${matched.name} di Diginala dengan akses instan dan pembayaran QRIS aman.`).slice(0, 158);
      const canonical = `${origin}/${matched.categorySlug}/${matched.slug}`;
      const hasCover = Boolean(matched.coverUrl);
      const image = hasCover ? `${origin}${matched.coverUrl}` : defaultImage;
      const imageAlt = hasCover ? `${matched.name} — ${matched.formatLabel} di Diginala` : siteSeo.ogImageAlt;
      const price = matched.promotionPreview?.discountedPrice ?? matched.price;
      const ldJson = JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'Product',
        name: matched.name,
        description: desc,
        sku: matched.sku,
        image: [image],
        url: canonical,
        offers: {
          '@type': 'Offer',
          priceCurrency: 'IDR',
          price,
          availability: 'https://schema.org/InStock',
          url: canonical,
        },
      }).replace(/</g, '\\u003c');

      updated = updated
        .replace(/<title>[\s\S]*?<\/title>/i, () => `<title>${escapeHtml(title)}</title>`)
        .replace(/<meta\s+name="description"\s+content="[^"]*"\s*\/?>/i, () => `<meta name="description" content="${escapeHtml(desc)}" />`)
        .replace(/<meta\s+name="robots"\s+content="[^"]*"\s*\/?>/i, () => `<meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1" />`)
        .replace(/<meta\s+property="og:type"\s+content="[^"]*"\s*\/?>/i, () => `<meta property="og:type" content="product" />`)
        .replace(/<meta\s+property="og:title"\s+content="[^"]*"\s*\/?>/i, () => `<meta property="og:title" content="${escapeHtml(title)}" />`)
        .replace(/<meta\s+property="og:description"\s+content="[^"]*"\s*\/?>/i, () => `<meta property="og:description" content="${escapeHtml(desc)}" />`)
        .replace(/<meta\s+property="og:url"\s+content="[^"]*"\s*\/?>/i, () => `<meta property="og:url" content="${escapeHtml(canonical)}" />`)
        .replace(/<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/?>/i, () => `<meta name="twitter:title" content="${escapeHtml(title)}" />`)
        .replace(/<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/?>/i, () => `<meta name="twitter:description" content="${escapeHtml(desc)}" />`)
        .replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/?>/i, () => `<link rel="canonical" href="${escapeHtml(canonical)}" />`)
        .replace('</head>', () => `  <script type="application/ld+json" id="diginala-live-product-ld">${ldJson}</script>\n  </head>`);
      updated = applyOgMeta(updated, {
        image,
        alt: imageAlt,
        width: hasCover ? 1200 : siteSeo.ogImageWidth,
        height: hasCover ? 1200 : siteSeo.ogImageHeight,
      });
      return { html: updated, status: 200 };
    }
  }

  // Fallback: all other pages use CMS dynamic OG cover
  updated = applyOgMeta(updated, {
    image: defaultImage,
    alt: siteSeo.ogImageAlt,
    width: siteSeo.ogImageWidth,
    height: siteSeo.ogImageHeight,
  });
  return { html: updated };
}

async function startServer() {
  // Initialize centralized SQLite DB & auto-grouped root storage/
  getDb();
  startDbMaintenance();
  startViewsFlush();
  ensureStorageDirectories();

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');
  app.use(compression({ threshold: 1024 }));
  app.use(corsMiddleware);

  // Preserve raw body for webhook HMAC verification
  app.use(
    express.json({
      limit: '1mb',
      verify: (req, _res, buf) => {
        (req as express.Request).rawBody = buf;
      },
    }),
  );

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  // Mount unified backend API router when VITE_API_BASE_URL is unset (single-origin preview / unified mode)
  app.use(createApiRouter());

  app.get('/favicon.ico', (_req, res) => {
    res.redirect(301, '/favicon.svg');
  });

  // Live SEO endpoints generated directly from centralized SQLite catalog
  app.get('/robots.txt', (req, res) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(buildRobotsTxt(resolveRequestOrigin(req)));
  });

  app.get('/sitemap.xml', (req, res) => {
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(buildLiveSitemapXml(resolveRequestOrigin(req)));
  });

  app.get('/llms.txt', (req, res) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(buildLiveLlmsTxt(resolveRequestOrigin(req), false));
  });

  app.get('/llms-full.txt', (req, res) => {
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=300');
    res.send(buildLiveLlmsTxt(resolveRequestOrigin(req), true));
  });

  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      configFile: path.resolve(ROOT_DIR, 'vite.config.ts'),
      server: { middlewareMode: true },
      appType: 'custom',
    });
    app.use(vite.middlewares);

    app.use(async (req: Request, res: Response, next: NextFunction) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      const { pathname, search } = parseOriginalUrl(req.originalUrl);
      if (pathname.startsWith('/assets/') && MISSING_ASSET_EXT_RE.test(pathname)) {
        res.status(404).type('text/plain').send('Not Found');
        return;
      }
      try {
        const origin = resolveRequestOrigin(req);
        let template = fs.readFileSync(path.resolve(__dirname, 'index.html'), 'utf-8');
        template = await vite.transformIndexHtml(`${pathname}${search}`, template);
        const base = injectSeoIntoHtml(template, pathname, search, origin);
        const live = injectLiveSeo(base.html, pathname, origin);
        res.status(live.status ?? base.status).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(live.html);
      } catch (err) {
        vite.ssrFixStacktrace(err as Error);
        next(err);
      }
    });
  } else {
    const distDir = path.resolve(APP_BUILD_DIR, 'toko');
    const cachedTemplate = fs.readFileSync(path.resolve(distDir, 'index.html'), 'utf-8');
    app.use('/assets', express.static(path.resolve(distDir, 'assets'), { index: false, maxAge: '365d', immutable: true }));
    app.use(express.static(distDir, { index: false, maxAge: '1h' }));

    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method !== 'GET' && req.method !== 'HEAD') {
        next();
        return;
      }
      const { pathname, search } = parseOriginalUrl(req.originalUrl);
      if ((pathname.startsWith('/assets/') || pathname.startsWith('/src/')) && MISSING_ASSET_EXT_RE.test(pathname)) {
        res.status(404).type('text/plain').send('Not Found');
        return;
      }
      const origin = resolveRequestOrigin(req);
      const base = injectSeoIntoHtml(cachedTemplate, pathname, search, origin);
      const live = injectLiveSeo(base.html, pathname, origin);
      res.status(live.status ?? base.status).set({ 'Content-Type': 'text/html; charset=utf-8' }).end(live.html);
    });
  }

  app.use((err: Error & { status?: number; statusCode?: number }, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status || err.statusCode || (err instanceof URIError ? 400 : 500);
    if (status >= 500) console.error('[diginala-toko] Server error:', err);
    res.status(status).type('text/plain; charset=utf-8').send(status === 400 ? 'Bad Request' : 'Internal Server Error');
  });

  const server = app.listen(PORTS.toko, HOST, () => {
    console.log(`[diginala-toko] Listening on http://${HOST}:${PORTS.toko} (${IS_PRODUCTION ? 'production' : 'development'})`);
  });

  const shutdown = () => {
    stopViewsFlush();
    server.close(() => {
      void flushProductViews().finally(() => {
        closeDb();
        process.exit(0);
      });
    });
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

startServer().catch((err) => {
  console.error('[diginala-toko] Failed to start:', err);
  process.exit(1);
});
