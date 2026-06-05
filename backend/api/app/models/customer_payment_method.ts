import { DateTime } from 'luxon'
import { BaseModel, belongsTo, column } from '@adonisjs/lucid/orm'
import encryption from '@adonisjs/core/services/encryption'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import User from '#models/user'

export default class CustomerPaymentMethod extends BaseModel {
  static tableName = 'customer_payment_methods'

  @column({ isPrimary: true })
  declare id: number

  @column()
  declare userId: string

  @column({
    prepare: (value) => (value !== null && value !== undefined ? encryption.encrypt(value) : null),
    consume: (value) => {
      if (!value) return null
      try {
        const decrypted = encryption.decrypt<string>(value)
        return decrypted === null ? value : decrypted
      } catch {
        return value
      }
    },
  })
  declare xenditCustomerId: string

  @column()
  declare xenditPaymentMethodId: string

  @column()
  declare type: string

  @column()
  declare channelCode: string | null

  @column()
  declare status: string

  @column()
  declare displayName: string | null

  @column()
  declare maskedAccount: string | null

  @column()
  declare isDefault: boolean

  @column({
    prepare: (value) => (value ? JSON.stringify(value) : null),
    consume: (value) => (typeof value === 'string' ? JSON.parse(value) : value),
  })
  declare actions: Array<Record<string, unknown>> | null

  @column({
    prepare: (value) => {
      if (!value) return null
      const serialized = JSON.stringify(value)
      const encrypted = encryption.encrypt(serialized)
      return JSON.stringify({ encrypted })
    },
    consume: (value) => {
      if (!value) return null
      let parsed = value
      if (typeof value === 'string') {
        try {
          parsed = JSON.parse(value)
        } catch {
          return value
        }
      }
      if (parsed && typeof parsed === 'object' && 'encrypted' in parsed) {
        const encryptedValue = (parsed as any).encrypted
        if (typeof encryptedValue === 'string') {
          try {
            const decrypted = encryption.decrypt<string>(encryptedValue)
            return decrypted ? JSON.parse(decrypted) : null
          } catch {
            return parsed
          }
        }
      }
      return parsed
    },
  })
  declare metadata: Record<string, unknown> | null

  @column.dateTime()
  declare activatedAt: DateTime | null

  @column.dateTime({ autoCreate: true, serializeAs: 'createdAt' })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: 'updatedAt' })
  declare updatedAt: DateTime

  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>
}
