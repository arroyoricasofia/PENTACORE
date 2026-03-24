import { type FacebookWebhookPayload } from '@pentacore/validators'
import ConversationsService from '#services/conversations_service'
import MessagesService from '#services/messages_service'
import { inject } from '@adonisjs/core'

@inject()
export default class IncomingFacebookMessageJob {
  constructor(
    protected conversations: ConversationsService,
    protected messages: MessagesService
  ) {}
  async handle(payload: FacebookWebhookPayload) {
    for (const entry of payload.entry) {
      for (const messaging of entry.messaging) {
        const conversation = await this.conversations.findOrCreateFromFacebook(messaging)
        await this.messages.createFromFacebook(conversation.id, messaging)
      }
    }
  }
}
