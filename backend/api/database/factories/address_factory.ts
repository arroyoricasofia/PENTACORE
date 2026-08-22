import factory from '@adonisjs/lucid/factories'
import Address from '#models/address'

// Disabled for now as requested
export const AddressFactory = factory
  .define(Address, () => {
    return {} as any
  })
  .build()
