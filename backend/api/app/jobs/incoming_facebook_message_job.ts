import { type FacebookWebhookPayload } from '@pentacore/validators'
import ConversationsService from '#services/conversations_service'
import MessagesService from '#services/messages_service'
import FacebookPage from '#models/facebook_page'
import { inject } from '@adonisjs/core'
import logger from '@adonisjs/core/services/logger'

@inject()
export default class IncomingFacebookMessageJob {
  constructor(
    protected conversations: ConversationsService,
    protected messages: MessagesService
  ) {}
  async handle(payload: FacebookWebhookPayload) {
    for (const entry of payload.entry) {
      for (const messaging of entry.messaging) {
        logger.info('Processing Facebook messaging event: %j', messaging)

        // Skip non-message events (delivery receipts, read receipts, postbacks, etc.)
        if (!messaging.message) {
          logger.info('Skipping non-message Facebook event for sender %s', messaging.sender.id)
          continue
        }

        // Skip echoes (messages sent BY the Page)
        if (messaging.message.is_echo) {
          logger.info('Skipping echo message for page %s (is_echo: true)', messaging.sender.id)
          continue
        }

        // Failsafe: check if sender ID matches any Page ID in our database
        const isPage = await FacebookPage.query().where('pageId', messaging.sender.id).first()
        if (isPage) {
          logger.info('Skipping message sent by the Page itself (%s)', messaging.sender.id)
          continue
        }

        try {
          const conversation = await this.conversations.findOrCreateFromFacebook(messaging)
          await this.messages.createFromFacebook(conversation.id, messaging)
        } catch (err) {
          logger.error(
            'Failed to process Facebook message from sender %s: %j',
            messaging.sender.id,
            err
          )
        }
      }
    }
  }
}
