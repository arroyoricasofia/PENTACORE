import {
  AngularNodeAppEngine,
  createNodeRequestHandler,
  isMainModule,
  writeResponseToNodeResponse,
} from '@angular/ssr/node';
import express from 'express';
import { join } from 'node:path';
import { environment } from './environments/environment';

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

    const apiResponse = await fetch(targetUrl, {
      headers: {
        'Origin': clientOrigin,
        'X-Forwarded-Host': host,
        'X-Forwarded-Proto': protocol,
      },
    });

    if (!apiResponse.ok) {
      return next();
    }

    const content = await apiResponse.text();
    res.setHeader(
      'Content-Type',
      isSitemap ? 'application/xml; charset=utf-8' : 'text/plain; charset=utf-8'
    );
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
 * Serve static files from /browser
 */
app.use(
  express.static(browserDistFolder, {
    maxAge: '1y',
    index: false,
    redirect: false,
  })
);

import { BRAND_CONFIG_TOKEN } from './app/core/tokens/brand-config.token';

/**
 * Handle all other requests by rendering the Angular application.
 */
app.use(async (req, res, next) => {
  if (req.path.match(/\.(js|css|png|jpg|jpeg|gif|ico|svg|woff|woff2|ttf|eot|map|json)$/i)) {
    res.status(404).send('Not found');
    return;
  }

  let brandConfig = null;
  try {
    const apiBase = environment.apiUrl || process.env['API_URL'] || 'http://localhost:3333';
    const brandUrl = `${apiBase.replace(/\/+$/, '')}/brand`;
    const host = req.get('x-forwarded-host') || req.get('host') || 'localhost';
    const protocol = req.get('x-forwarded-proto') || req.protocol || 'http';
    const clientOrigin = `${protocol}://${host}`;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);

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
      brandConfig = await brandRes.json();
    }
  } catch (err) {
    // Graceful fallback to null if API is temporarily unavailable
    console.error('SSR: Failed to fetch server-side brand config:', err);
  }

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
