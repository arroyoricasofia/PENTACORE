import { test } from '@japa/runner'
import { SitemapService } from '#services/sitemap_service'

test.group('SitemapService', () => {
  const service = new SitemapService()

  test('generateRobotsTxt produces correct crawler directives and sitemap pointer', ({
    assert,
  }) => {
    const robotsTxt = service.generateRobotsTxt('https://store.pentacore.ph')

    assert.include(robotsTxt, 'User-agent: *')
    assert.include(robotsTxt, 'Allow: /')
    assert.include(robotsTxt, 'Allow: /product/')
    assert.include(robotsTxt, 'Disallow: /account/')
    assert.include(robotsTxt, 'Disallow: /checkout/')
    assert.include(robotsTxt, 'Disallow: /cart')
    assert.include(robotsTxt, 'Disallow: /auth/')
    assert.include(robotsTxt, 'Sitemap: https://store.pentacore.ph/sitemap.xml')
  })

  test('escapeXml safely sanitizes XML special characters', ({ assert }) => {
    const raw = 'Plywood & Lumber <"Grade A"> \'Premium\''
    const escaped = (service as any).escapeXml(raw)

    assert.equal(escaped, 'Plywood &amp; Lumber &lt;&quot;Grade A&quot;&gt; &apos;Premium&apos;')
  })
})
