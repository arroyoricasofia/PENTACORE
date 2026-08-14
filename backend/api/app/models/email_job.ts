import { BaseModel, beforeCreate, column } from '@adonisjs/lucid/orm'
import { DateTime } from 'luxon'
import { randomUUID } from 'node:crypto'

export type EmailJobStatus = 'pending' | 'processing' | 'sent' | 'failed'

export type EmailJobType = 'password_reset' | 'email_verification' | 'order_ready_for_pickup'

export default class EmailJob extends BaseModel {
  static selfAssignPrimaryKey = true

  @column({ isPrimary: true })
  declare id: string

  @column()
  declare idempotencyKey: string

  @column()
  declare type: EmailJobType

  @column()
  declare recipient: string

  @column()
  declare payload: Record<string, any>

  @column()
  declare priority: number

  @column()
  declare status: EmailJobStatus

  @column()
  declare attempts: number

  @column()
  declare maxAttempts: number

  @column.dateTime()
  declare nextAttemptAt: DateTime

  @column.dateTime()
  declare processingStartedAt: DateTime | null

  @column()
  declare lastError: string | null

  @column.dateTime()
  declare sentAt: DateTime | null

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @beforeCreate()
  static assignUuid(job: EmailJob) {
    if (!job.id) job.id = randomUUID()
  }
}
