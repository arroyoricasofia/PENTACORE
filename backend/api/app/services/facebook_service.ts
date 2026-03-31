import { type FacebookWebhookPayload } from '@pentacore/validators'
import { FacebookWebhookSchema } from '@pentacore/validators'
import env from '#start/env'
import FacebookPage from '#models/facebook_page'
import logger from '@adonisjs/core/services/logger'
import { inject } from '@adonisjs/core'
import axios from 'axios'
import { createHmac } from 'node:crypto'

@inject()
export default class FacebookService {
  private readonly graphUrl = 'https://graph.facebook.com/v19.0'

  async verifyWebhook(token: string, challenge: string): Promise<string> {
    const secret = env.get('FACEBOOK_VERIFY_TOKEN')
    if (token === secret) {
      logger.info('Facebook webhook verified successfully')
      return challenge
    }
    logger.warn('Facebook webhook verification failed — token mismatch')
    throw new Error('Invalid verification token')
  }

  verifySignature(rawBody: string, signature: string | undefined): boolean {
    if (!signature) {
      logger.warn('No X-Hub-Signature-256 header present')
      return false
    }

    const appSecret = env.get('FACEBOOK_APP_SECRET')
    const expectedSignature =
      'sha256=' + createHmac('sha256', appSecret).update(rawBody).digest('hex')

    if (signature !== expectedSignature) {
      logger.warn('Facebook webhook signature mismatch')
      return false
    }

    return true
  }

  async parseWebhookPayload(payload: unknown): Promise<FacebookWebhookPayload> {
    logger.info('Parsing Facebook webhook payload')
    return FacebookWebhookSchema.parse(payload)
  }

  async getPageToken(pageId: string): Promise<string> {
    // 1. Check the database for a page-specific token
    const page = await FacebookPage.query()
      .where('page_id', pageId)
      .where('is_active', true)
      .first()

    if (page) {
      logger.info('Using stored token for page %s (%s)', page.name ?? pageId, pageId)
      return page.accessToken
    }

    // 2. Fallback to the primary env token
    logger.info('No stored token for page %s, falling back to env token', pageId)
    return env.get('FACEBOOK_PAGE_ACCESS_TOKEN')
  }

  async getUserProfile(
    psid: string,
    pageId: string
  ): Promise<{ firstName: string; lastName: string } | null> {
    const accessToken = await this.getPageToken(pageId)

    logger.info('Fetching Facebook user profile for PSID %s from page %s', psid, pageId)

    try {
      const response = await axios.get(`${this.graphUrl}/${psid}`, {
        params: {
          fields: 'first_name,last_name',
          access_token: accessToken,
        },
      })
      logger.info('Successfully fetched Facebook user profile: %j', response.data)
      return {
        firstName: response.data.first_name ?? '',
        lastName: response.data.last_name ?? '',
      }
    } catch (error: any) {
      logger.error(
        'Failed to fetch Facebook user profile: %j',
        error.response?.data ?? error.message
      )
      return null
    }
  }

  async sendMessage(recipientId: string, pageId: string, message: string) {
    const accessToken = await this.getPageToken(pageId)

    logger.info('Sending Facebook message to %s from page %s', recipientId, pageId)

    const body = {
      recipient: { id: recipientId },
      messaging_type: 'RESPONSE',
      message: { text: message },
    }

    try {
      const response = await axios.post(`${this.graphUrl}/me/messages`, body, {
        params: { access_token: accessToken },
      })
      logger.info('Successfully sent Facebook message: %j', response.data)
      return response.data
    } catch (error: any) {
      logger.error('Failed to send Facebook message: %j', error.response?.data ?? error.message)
      throw error
    }
  }

  async sendAttachment(recipientId: string, pageId: string, type: string, url: string) {
    const accessToken = await this.getPageToken(pageId)

    logger.info('Sending Facebook attachment (%s) to %s from page %s', type, recipientId, pageId)

    const body = {
      recipient: { id: recipientId },
      messaging_type: 'RESPONSE',
      message: {
        attachment: {
          type,
          payload: {
            url,
            is_reusable: true,
          },
        },
      },
    }

    try {
      const response = await axios.post(`${this.graphUrl}/me/messages`, body, {
        params: { access_token: accessToken },
      })
      logger.info('Successfully sent Facebook attachment: %j', response.data)
      return response.data
    } catch (error: any) {
      logger.error('Failed to send Facebook attachment: %j', error.response?.data ?? error.message)
      throw error
    }
  }
}
