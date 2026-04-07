import { DateTime } from 'luxon'
import { BaseModel, column, belongsTo } from '@adonisjs/lucid/orm'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import { DeliveryMethod, PaymentMethod } from '@pentacore/models'
import User from '#models/user'
import Address from '#models/address'

export default class CustomerProfile extends BaseModel {
  @column({ isPrimary: true })
  declare id: number

  @column()
  declare userId: string

  @column()
  declare xenditCustomerId: string

  @column()
  declare companyName: string | null

  @column()
  declare defaultDeliveryMethod: DeliveryMethod | null

  @column()
  declare defaultPaymentMethod: PaymentMethod | null

  @column()
  declare defaultShippingAddressId: string | null

  @column()
  declare defaultBillingAddressId: string | null

  @column()
  declare walletBalance: number

  @column.dateTime({ autoCreate: true, serializeAs: null })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true, serializeAs: null })
  declare updatedAt: DateTime

  @belongsTo(() => User)
  declare user: BelongsTo<typeof User>

  @belongsTo(() => Address, {
    foreignKey: 'defaultShippingAddressId',
  })
  declare shippingAddress: BelongsTo<typeof Address>

  @belongsTo(() => Address, {
    foreignKey: 'defaultBillingAddressId',
  })
  declare billingAddress: BelongsTo<typeof Address>
}
