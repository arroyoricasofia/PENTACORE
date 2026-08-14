import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import { SitemapService } from '#services/sitemap_service'

@inject()
export default class SeoController {
  constructor(protected sitemapService: SitemapService) {}

  async sitemap({ request, response }: HttpContext) {
    const origin =
      request.header('origin') || request.header('x-forwarded-host')
        ? `${request.protocol()}://${request.header('x-forwarded-host') || request.header('host')}`
        : undefined

    const xml = await this.sitemapService.generateSitemapXml(origin)

    response.header('Content-Type', 'application/xml; charset=utf-8')
    response.header('Cache-Control', 'public, max-age=3600, s-maxage=86400')
    return response.send(xml)
  }

  async robots({ request, response }: HttpContext) {
    const origin =
      request.header('origin') || request.header('x-forwarded-host')
        ? `${request.protocol()}://${request.header('x-forwarded-host') || request.header('host')}`
        : undefined

    const robotsTxt = this.sitemapService.generateRobotsTxt(origin)

    response.header('Content-Type', 'text/plain; charset=utf-8')
    response.header('Cache-Control', 'public, max-age=86400')
    return response.send(robotsTxt)
  }
}
