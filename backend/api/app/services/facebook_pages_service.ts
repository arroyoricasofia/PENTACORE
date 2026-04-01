import {
  type CreateFacebookPageRequest,
  type UpdateFacebookPageRequest,
} from '@pentacore/validators'
import logger from '@adonisjs/core/services/logger'
import FacebookPage from '#models/facebook_page'
import { inject } from '@adonisjs/core'

@inject()
export default class FacebookPagesService {
  async list() {
    logger.info('Fetching all Facebook pages')

    const pages = await FacebookPage.query().orderBy('created_at', 'desc')

    logger.info('Successfully fetched %d Facebook pages', pages.length)
    return pages.map((page) => page.toJSON())
  }

  async get(id: string) {
    logger.info('Fetching Facebook page %s', id)

    const page = await FacebookPage.findOrFail(id)

    logger.info('Successfully fetched Facebook page %s', id)
    return page.toJSON()
  }

  async create(request: CreateFacebookPageRequest) {
    logger.info('Creating Facebook page with pageId %s', request.pageId)

    const page = await FacebookPage.create({
      pageId: request.pageId,
      name: request.name,
      accessToken: request.accessToken,
      isActive: true,
    })

    logger.info('Successfully created Facebook page %s (%s)', page.id, request.pageId)
    return page.toJSON()
  }

  async update(id: string, request: UpdateFacebookPageRequest) {
    logger.info('Updating Facebook page %s', id)

    const page = await FacebookPage.findOrFail(id)

    if (request.name !== undefined) {
      page.name = request.name
    }
    if (request.accessToken !== undefined) {
      page.accessToken = request.accessToken
    }
    if (request.isActive !== undefined) {
      page.isActive = request.isActive
    }

    await page.save()

    logger.info('Successfully updated Facebook page %s', id)
    return page.toJSON()
  }

  async destroy(id: string) {
    logger.info('Deleting Facebook page %s', id)

    const page = await FacebookPage.findOrFail(id)
    await page.delete()

    logger.info('Successfully deleted Facebook page %s', id)
    return { message: 'Facebook page deleted successfully' }
  }
}
