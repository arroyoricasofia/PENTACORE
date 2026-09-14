import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { environment } from './environments/environment';
import { BRAND_CONFIG_TOKEN } from './app/core/tokens/brand-config.token';
import type { BrandConfig } from './app/core/services/brand-theme.service';

const browserDistFolder = join(import.meta.dirname, '../browser');

const app = express();
const angularApp = new AngularNodeAppEngine();

/**
 * SEO & Search Engine Endpoints (sitemap.xml and robots.txt)
 * Streams real-time sitemap XML and crawler directives directly from the API backend.
 */
app.get(['/sitemap.xml', '/robots.txt'], async (req, res, next) => {
  try {
    const apiBase = environment.apiUrl || process.env['API_URL'] || 'http://localhost:3333';
    const isSitemap = req.path.endsWith('.xml');
    const targetUrl = `${apiBase.replace(/\/+$/, '')}${req.path}`;

    const host = req.get('x-forwarded-host') || req.get('host') || 'localhost';
    const protocol = req.get('x-forwarded-proto') || req.protocol || 'http';
    const clientOrigin = `${protocol}://${host}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2500);

    const apiRes = await fetch(targetUrl, {
      signal: controller.signal,
      headers: {
        'Origin': clientOrigin,
        'X-Forwarded-Host': host,
        'X-Forwarded-Proto': protocol,
      },
    });
    clearTimeout(timeout);

    if (!apiRes.ok) {
      return next();
    }

    const content = await apiRes.text();
    res.setHeader('Content-Type', isSitemap ? 'application/xml; charset=utf-8' : 'text/plain; charset=utf-8');
    res.setHeader(
      'Cache-Control',
      isSitemap ? 'public, max-age=3600, s-maxage=86400' : 'public, max-age=86400'
    );
    return res.status(200).send(content);
  } catch (err) {
    console.error('Error fetching SEO endpoint from API:', err);
    return next();
  }
});

/**
 * In-memory cache for brand config in SSR server to prevent API hammering
 */
interface CachedBrandConfig {
  config: BrandConfig | null;
  timestamp: number;
}
let cachedBrand: CachedBrandConfig | null = null;
const BRAND_CACHE_TTL_MS = 60_000; // 60 seconds TTL

async function getOrFetchBrandConfig(req: express.Request): Promise<BrandConfig | null> {
  const now = Date.now();
  if (cachedBrand && now - cachedBrand.timestamp < BRAND_CACHE_TTL_MS) {
    return cachedBrand.config;
  }

  try {
    const apiBase = environment.apiUrl || process.env['API_URL'] || 'http://localhost:3333';
    const brandUrl = `${apiBase.replace(/\/+$/, '')}/brand`;
    const host = req.get('x-forwarded-host') || req.get('host') || 'localhost';
    const protocol = req.get('x-forwarded-proto') || req.protocol || 'http';
    const clientOrigin = `${protocol}://${host}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2500);

    const brandRes = await fetch(brandUrl, {
      signal: controller.signal,
      headers: {
        'Origin': clientOrigin,
        'X-Forwarded-Host': host,
        'X-Forwarded-Proto': protocol,
      },
    });
    clearTimeout(timeout);

    if (brandRes.ok) {
      const config = (await brandRes.json()) as BrandConfig;
      cachedBrand = { config, timestamp: now };
      return config;
    }
  } catch (err) {
    console.error('SSR: Error fetching brand config:', err);
  }

  return cachedBrand?.config || null;
}

/**
 * Dynamic Brand Favicons & Icons
 * Serves active brand favicons directly on the store's same-origin to satisfy
 * Google Search Central same-origin requirements, crawlers, Opera, Safari, and Firefox.
 */
const BRAND_ICON_ROUTES = [
  '/favicon.ico',
  '/favicon-48x48.png',
  '/favicon-32x32.png',
  '/favicon-16x16.png',
  '/favicon-192x192.png',
  '/android-chrome-192x192.png',
  '/android-chrome-512x512.png',
  '/apple-touch-icon.png',
  '/apple-touch-icon-precomposed.png',
];

interface FaviconVariantRef {
  url?: string;
}

interface StoreFaviconMap {
  url?: string;
  ico?: FaviconVariantRef;
  png48?: FaviconVariantRef;
  png32?: FaviconVariantRef;
  png16?: FaviconVariantRef;
  androidChrome192?: FaviconVariantRef;
  androidChrome512?: FaviconVariantRef;
  appleTouchIcon?: FaviconVariantRef;
}

app.get(BRAND_ICON_ROUTES, async (req, res, next) => {
  try {
    const brandConfig = await getOrFetchBrandConfig(req);
    const storeFavicon = (brandConfig?.store_favicon || brandConfig?.favicon) as StoreFaviconMap | undefined;

    const path = req.path.toLowerCase();

    if (!storeFavicon) {
      if (path.endsWith('.ico') || path.includes('apple-touch-icon') || path.includes('192x192')) {
        return next(); // Served directly by express.static
      }
      const staticFilePath = join(browserDistFolder, req.path);
      if (existsSync(staticFilePath)) {
        return next();
      }
      const fallbackHighRes = join(browserDistFolder, 'favicon-192x192.png');
      if (existsSync(fallbackHighRes)) {
        res.setHeader('Content-Type', 'image/png');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.status(200).sendFile(fallbackHighRes);
      }
      return next();
    }
    let targetVariantUrl: string | undefined;
    let contentType = 'image/png';

    if (path.endsWith('.ico')) {
      targetVariantUrl = storeFavicon.ico?.url || storeFavicon.url;
      contentType = 'image/x-icon';
    } else if (path.includes('48x48')) {
      targetVariantUrl = storeFavicon.png48?.url || storeFavicon.url;
    } else if (path.includes('32x32')) {
      targetVariantUrl = storeFavicon.png32?.url || storeFavicon.url;
    } else if (path.includes('16x16')) {
      targetVariantUrl = storeFavicon.png16?.url || storeFavicon.url;
    } else if (path.includes('192x192')) {
      targetVariantUrl = storeFavicon.androidChrome192?.url || storeFavicon.url;
    } else if (path.includes('512x512')) {
      targetVariantUrl = storeFavicon.androidChrome512?.url || storeFavicon.url;
    } else if (path.includes('apple-touch-icon')) {
      targetVariantUrl = storeFavicon.appleTouchIcon?.url || storeFavicon.url;
    }

    if (!targetVariantUrl) {
      return next();
    }

    const apiBase = environment.apiUrl || process.env['API_URL'] || 'http://localhost:3333';
    let fullUrl = targetVariantUrl;
    if (!fullUrl.startsWith('http://') && !fullUrl.startsWith('https://')) {
      const cleanPath = fullUrl.startsWith('/') ? fullUrl.substring(1) : fullUrl;
      fullUrl = `${apiBase.replace(/\/+$/, '')}/${cleanPath}`;
    }

    const iconRes = await fetch(fullUrl);
    if (!iconRes.ok) {
      return next();
    }

    const buffer = Buffer.from(await iconRes.arrayBuffer());
    res.setHeader('Content-Type', contentType);
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800');
    return res.status(200).send(buffer);
  } catch (err) {
    console.error('Error streaming brand icon:', err);
    return next();
  }
});

/**
 * Web App Manifest (PWA, Opera Speed Dial, Chrome & Edge)
 */
app.get(['/manifest.webmanifest', '/manifest.json'], async (req, res, next) => {
  try {
    const brandConfig = await getOrFetchBrandConfig(req);
    const companyName = brandConfig?.company_name?.trim() || 'Pentacore';
    const primaryColor = brandConfig?.primary_color || '#0d47a1';

    const manifest = {
      name: `${companyName} Store`,
      short_name: companyName,
      start_url: '/',
      display: 'standalone',
      background_color: '#ffffff',
      theme_color: primaryColor,
      icons: [
        {
          src: '/favicon-192x192.png',
          sizes: '192x192',
          type: 'image/png',
          purpose: 'any maskable',
        },
        {
          src: '/android-chrome-512x512.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any maskable',
        },
      ],
    };

    res.setHeader('Content-Type', 'application/manifest+json; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=86400, s-maxage=604800');
    return res.status(200).json(manifest);
  } catch (err) {
    console.error('Error serving manifest:', err);
    return next();
  }
});

/**
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  })
);

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use(async (req, res, next) => {
  if (req.path.match(/\.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot|map|json)$/i)) {
    res.status(404).send('Not found');
    return;
  }

  const brandConfig = await getOrFetchBrandConfig(req);

  angularApp
    .handle(req, {
      providers: [
        {
          provide: BRAND_CONFIG_TOKEN,
          useValue: brandConfig,
        },
      ],
    })
    .then(response => (response ? writeResponseToNodeResponse(response, res) : next()))
    .catch(next);
});

/**
 * Start the server if this module is the main entry point, or it is ran via PM2.
 * The server listens on the port defined by the `PORT` environment variable, or defaults to 4000.
 */
if (isMainModule(import.meta.url) || process.env['pm_id']) {
  const port = process.env['PORT'] || 4000;
  app.listen(port, error => {
    if (error) {
      throw error;
    }
  });
}

/**
 * Request handler used by the Angular CLI (for dev-server and during build) or Firebase Cloud Functions.
 */
export const reqHandler = createNodeRequestHandler(app);
