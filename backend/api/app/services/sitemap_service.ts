import Product from '#models/product'
import env from '#start/env'

interface StaticRoute {
  path: string
  changefreq: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never'
  priority: string
}

const STATIC_STORE_ROUTES: StaticRoute[] = [
  { path: '', changefreq: 'daily', priority: '1.0' },
  { path: '/about', changefreq: 'monthly', priority: '0.6' },
  { path: '/terms', changefreq: 'monthly', priority: '0.3' },
  { path: '/privacy', changefreq: 'monthly', priority: '0.3' },
  { path: '/feedback', changefreq: 'monthly', priority: '0.4' },
]

export class SitemapService {
  /**
   * Generates a dynamic Sitemap XML 0.9 feed including Google Image extensions for published products.
   */
  async generateSitemapXml(customBaseUrl?: string): Promise<string> {
    const rawBaseUrl = customBaseUrl || env.get('FRONTEND_URL', 'https://store.pentacore.ph')
    const baseUrl = rawBaseUrl.replace(/\/+$/, '')

    // Query non-deleted published products with their thumbnail image
    const products = await Product.query()
      .apply((scopes) => scopes.ignoreDeleted())
      .preload('thumbnail')
      .orderBy('updatedAt', 'desc')

    let xml = '<?xml version="1.0" encoding="UTF-8"?>\n'
    xml += '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"\n'
    xml += '        xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n'

    // 1. Core Static Pages
    const todayIso = new Date().toISOString().split('T')[0]
    for (const route of STATIC_STORE_ROUTES) {
      const pageUrl = `${baseUrl}${route.path}`
      xml += '  <url>\n'
      xml += `    <loc>${this.escapeXml(pageUrl)}</loc>\n`
      xml += `    <lastmod>${todayIso}</lastmod>\n`
      xml += `    <changefreq>${route.changefreq}</changefreq>\n`
      xml += `    <priority>${route.priority}</priority>\n`
      xml += '  </url>\n'
    }

    // 2. Dynamic Product Pages with Google Image Sitemap metadata
    for (const product of products) {
      if (!product.slug) continue

      const productUrl = `${baseUrl}/product/${product.slug}`
      const lastModDate = product.updatedAt ? product.updatedAt.toISODate() : todayIso

      xml += '  <url>\n'
      xml += `    <loc>${this.escapeXml(productUrl)}</loc>\n`
      if (lastModDate) {
        xml += `    <lastmod>${lastModDate}</lastmod>\n`
      }
      xml += '    <changefreq>weekly</changefreq>\n'
      xml += '    <priority>0.8</priority>\n'

      // Product Image XML extension
      const imageUrl = product.thumbnail?.url
      if (imageUrl) {
        const fullImageUrl = imageUrl.startsWith('http')
          ? imageUrl
          : `${baseUrl}${imageUrl.startsWith('/') ? '' : '/'}${imageUrl}`

        xml += '    <image:image>\n'
        xml += `      <image:loc>${this.escapeXml(fullImageUrl)}</image:loc>\n`
        xml += `      <image:title>${this.escapeXml(product.name)}</image:title>\n`
        xml += '    </image:image>\n'
      }

      xml += '  </url>\n'
    }

    xml += '</urlset>'
    return xml
  }

  /**
   * Generates a robots.txt file pointing to the dynamic sitemap and protecting private crawl routes.
   */
  generateRobotsTxt(customBaseUrl?: string): string {
    const rawBaseUrl = customBaseUrl || env.get('FRONTEND_URL', 'https://store.pentacore.ph')
    const baseUrl = rawBaseUrl.replace(/\/+$/, '')

    return [
      'User-agent: *',
      'Allow: /',
      'Allow: /product/',
      'Allow: /about',
      'Allow: /terms',
      'Allow: /privacy',
      'Allow: /feedback',
      'Disallow: /account/',
      'Disallow: /checkout/',
      'Disallow: /cart',
      'Disallow: /auth/',
      'Disallow: /wishlist',
      'Disallow: /notifications',
      'Disallow: /error/',
      'Disallow: /api/',
      '',
      `Sitemap: ${baseUrl}/sitemap.xml`,
      '',
    ].join('\n')
  }

  private escapeXml(unsafe: string): string {
    return unsafe.replace(/[<>&'"]/g, (char) => {
      switch (char) {
        case '<':
          return '&lt;'
        case '>':
          return '&gt;'
        case '&':
          return '&amp;'
        case '\'':
          return '&apos;'
        case '"':
          return '&quot;'
        default:
          return char
      }
    })
  }
}
