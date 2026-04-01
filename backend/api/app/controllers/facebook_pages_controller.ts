import { type HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import FacebookPagesService from '#services/facebook_pages_service'
import logger from '@adonisjs/core/services/logger'
import { z } from 'zod'
import {
  CreateFacebookPageRequestSchema,
  UpdateFacebookPageRequestSchema,
} from '@pentacore/validators'

@inject()
export default class FacebookPagesController {
  constructor(protected facebookPages: FacebookPagesService) {}

  async index({ response }: HttpContext) {
    logger.info('Retrieving Facebook pages index')

    try {
      const result = await this.facebookPages.list()
      logger.info('Successfully retrieved Facebook pages index')
      return response.ok({ data: result })
    } catch (error) {
      logger.error('Unable to retrieve Facebook pages index', error)
      return response.internalServerError({ message: 'Unable to retrieve Facebook pages' })
    }
  }

  async show({ params, response }: HttpContext) {
    logger.info('Retrieving Facebook page', { params })
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.error('Invalid Facebook page ID', { params, error: validateId.error })
      return response.badRequest(validateId.error)
    }

    try {
      const result = await this.facebookPages.get(validateId.data)
      logger.info('Successfully retrieved Facebook page', result)
      return response.ok(result)
    } catch (error) {
      logger.error('Unable to retrieve Facebook page', error)
      return response.internalServerError({ message: 'Unable to retrieve Facebook page' })
    }
  }

  async store({ request, response }: HttpContext) {
    logger.info('Creating new Facebook page')
    const validateRequest = CreateFacebookPageRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.error('Invalid Facebook page create request', { error: validateRequest.error })
      return response.badRequest(validateRequest.error)
    }

    try {
      const result = await this.facebookPages.create(validateRequest.data)
      logger.info('Successfully created Facebook page', result)
      return response.created(result)
    } catch (error) {
      logger.error('Unable to create Facebook page', error)
      return response.internalServerError({ message: 'Unable to create Facebook page' })
    }
  }

  async update({ params, request, response }: HttpContext) {
    logger.info('Updating Facebook page', { params })
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.error('Invalid Facebook page ID', { params, error: validateId.error })
      return response.badRequest(validateId.error)
    }

    const validateRequest = UpdateFacebookPageRequestSchema.safeParse(request.body())

    if (!validateRequest.success) {
      logger.error('Invalid Facebook page update request', { error: validateRequest.error })
      return response.badRequest(validateRequest.error)
    }

    try {
      const result = await this.facebookPages.update(validateId.data, validateRequest.data)
      logger.info('Successfully updated Facebook page', result)
      return response.ok(result)
    } catch (error) {
      logger.error('Unable to update Facebook page', error)
      return response.internalServerError({ message: 'Unable to update Facebook page' })
    }
  }

  async destroy({ params, response }: HttpContext) {
    logger.info('Deleting Facebook page', { params })
    const validateId = z.uuid().safeParse(params.id)

    if (!validateId.success) {
      logger.error('Invalid Facebook page ID', { params, error: validateId.error })
      return response.badRequest(validateId.error)
    }

    try {
      const result = await this.facebookPages.destroy(validateId.data)
      logger.info('Successfully deleted Facebook page')
      return response.ok(result)
    } catch (error) {
      logger.error('Unable to delete Facebook page', error)
      return response.internalServerError({ message: 'Unable to delete Facebook page' })
    }
  }
}
