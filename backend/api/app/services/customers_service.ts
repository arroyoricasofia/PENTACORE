import User from '#models/user'
import Address from '#models/address'
import logger from '@adonisjs/core/services/logger'
import { inject } from '@adonisjs/core'
import { UserType, CustomerProductDiscountStatus } from '@pentacore/models'
import AuditService from '#services/audit_service'
import type { HttpContext } from '@adonisjs/core/http'
import type {
  CustomerIndexRequest,
  UpdateCustomerRequest,
  AddressDto,
  AddressUpdateRequest,
} from '@pentacore/validators'
import { AddressService } from '#services/address_service'
import db from '@adonisjs/lucid/services/db'
import { PaymentsService } from '#services/payments_service'

@inject()
export class CustomersService {
  constructor(
    protected addressService: AddressService,
    protected payments: PaymentsService,
    protected audit: AuditService
  ) {}

  async customersIndex(request: CustomerIndexRequest) {
    logger.info(`Fetching customers`, request)

    const hasTimeline = Boolean(request.orderStartDate || request.orderEndDate)

    const customersQuery = User.query()
      .leftJoin(
        'customer_activity_summaries as customer_activity',
        'users.id',
        'customer_activity.customer_id'
      )
      .preload('customerProfile')
      .preload('addresses')
      .preload('customerProductDiscounts')

    if (hasTimeline) {
      customersQuery
        .select('users.*')
        .select(
          db.raw(
            `(SELECT MAX(created_at) FROM customer_orders WHERE customer_orders.user_id = users.id${
              request.orderStartDate ? ` AND created_at >= '${request.orderStartDate}'` : ''
            }${request.orderEndDate ? ` AND created_at <= '${request.orderEndDate}'` : ''}) as "lastOrderAt"`
          ),
          db.raw(
            `(SELECT COUNT(*) FROM customer_orders WHERE customer_orders.user_id = users.id${
              request.orderStartDate ? ` AND created_at >= '${request.orderStartDate}'` : ''
            }${request.orderEndDate ? ` AND created_at <= '${request.orderEndDate}'` : ''}) as "ordersCount"`
          ),
          db.raw(
            `(SELECT COUNT(*) FROM customer_product_discounts WHERE customer_product_discounts.user_id = users.id AND customer_product_discounts.status IN ('${CustomerProductDiscountStatus.PENDING}', '${CustomerProductDiscountStatus.PENDING_ADJUSTMENT}')) as "pendingDiscountsCount"`
          )
        )
    } else {
      customersQuery.select(
        'users.*',
        'customer_activity.last_order_at as lastOrderAt',
        'customer_activity.order_count as ordersCount',
        db.raw(
          `(SELECT COUNT(*) FROM customer_product_discounts WHERE customer_product_discounts.user_id = users.id AND customer_product_discounts.status IN ('${CustomerProductDiscountStatus.PENDING}', '${CustomerProductDiscountStatus.PENDING_ADJUSTMENT}')) as "pendingDiscountsCount"`
        )
      )
    }

    if (request.type && request.type.length > 0) {
      customersQuery.whereIn('user_type', request.type)
    } else {
      customersQuery.whereIn('user_type', [UserType.CUSTOMER, UserType.GUEST_CUSTOMER])
    }

    if (request.query) {
      customersQuery.where((builder) => {
        builder
          .whereILike('first_name', `%${request.query}%`)
          .orWhereILike('last_name', `%${request.query}%`)
          .orWhereILike('email', `%${request.query}%`)
      })
    }

    if (request.hasPendingDiscounts) {
      customersQuery.whereExists((subQuery) => {
        subQuery
          .from('customer_product_discounts')
          .whereRaw('customer_product_discounts.user_id = users.id')
          .whereIn('customer_product_discounts.status', [
            CustomerProductDiscountStatus.PENDING,
            CustomerProductDiscountStatus.PENDING_ADJUSTMENT,
          ])
      })
    }

    if (request.inactivity === 'active') {
      customersQuery.whereRaw(
        "customer_activity.last_order_at >= CURRENT_TIMESTAMP - INTERVAL '14 days'"
      )
    } else if (request.inactivity === 'inactive') {
      customersQuery.where((builder) => {
        builder
          .whereNull('customer_activity.last_order_at')
          .orWhereRaw("customer_activity.last_order_at < CURRENT_TIMESTAMP - INTERVAL '14 days'")
      })
    }

    if (request.inactivityReason === 'no_orders_ever') {
      customersQuery.whereNull('customer_activity.last_order_at')
    } else if (request.inactivityReason === 'no_order_in_last_14_days') {
      customersQuery
        .whereNotNull('customer_activity.last_order_at')
        .whereRaw("customer_activity.last_order_at < CURRENT_TIMESTAMP - INTERVAL '14 days'")
    }

    if (hasTimeline) {
      customersQuery.whereExists((subQuery) => {
        subQuery.from('customer_orders').whereRaw('customer_orders.user_id = users.id')

        if (request.orderStartDate) {
          subQuery.where('customer_orders.created_at', '>=', request.orderStartDate)
        }
        if (request.orderEndDate) {
          subQuery.where('customer_orders.created_at', '<=', request.orderEndDate)
        }
      })
    }

    if (request.sort === 'lastOrderAt') {
      if (hasTimeline) {
        customersQuery.orderByRaw(
          `"lastOrderAt" ${request.direction} NULLS ${request.direction === 'asc' ? 'FIRST' : 'LAST'}`
        )
      } else {
        customersQuery.orderByRaw(
          `customer_activity.last_order_at ${request.direction} NULLS ${request.direction === 'asc' ? 'FIRST' : 'LAST'}`
        )
      }
    } else if (request.sort === 'ordersCount') {
      if (hasTimeline) {
        customersQuery.orderByRaw(`"ordersCount" ${request.direction}`)
      } else {
        customersQuery.orderBy('ordersCount', request.direction)
      }
    } else if (request.sort === 'pendingDiscounts') {
      customersQuery.orderByRaw(`"pendingDiscountsCount" ${request.direction}`)
    } else {
      customersQuery.orderBy('users.created_at', request.direction)
    }

    const paginatedCustomers = await customersQuery.paginate(request.page, 10)

    logger.info('Customers query executed', {
      sql: customersQuery.toSQL().sql,
      total: paginatedCustomers.total,
      count: paginatedCustomers.length,
    })

    return paginatedCustomers
  }

  async getCustomer(id: string) {
    logger.info('Fetching customer with id', { id })
    const customer = await User.query()
      .leftJoin(
        'customer_activity_summaries as customer_activity',
        'users.id',
        'customer_activity.customer_id'
      )
      .select('users.*', 'customer_activity.last_order_at as lastOrderAt')
      .where('id', id)
      .whereIn('user_type', [UserType.CUSTOMER, UserType.GUEST_CUSTOMER])
      .preload('customerProfile', (profile) => {
        profile.preload('shippingAddress')
        profile.preload('billingAddress')
        profile.preload('noteAuthor', (q) => {
          q.select('id', 'firstName', 'lastName', 'email')
        })
      })
      .preload('addresses', (address) => {
        address.preload('country')
      })
      .preload('customerSocials')
      .preload('customerProductDiscounts')
      .firstOrFail()

    logger.info('retrieved customer', customer)
    return customer
  }

  async updateInfo(id: string, data: UpdateCustomerRequest, actor?: User, ctx?: HttpContext) {
    logger.info('Updating customer profile', { id, data })
    const customer = await User.query()
      .where('id', id)
      .whereIn('user_type', [UserType.CUSTOMER, UserType.GUEST_CUSTOMER])
      .preload('customerProfile')
      .firstOrFail()

    const oldValues = customer.toJSON()

    if (data.firstName !== undefined) {
      customer.firstName = data.firstName
    }
    if (data.lastName !== undefined) {
      customer.lastName = data.lastName
    }
    if (data.contactNo !== undefined) {
      customer.contactNo = data.contactNo

      if (customer.customerProfile?.xenditCustomerId) {
        try {
          await this.payments.updateCustomer(customer.customerProfile.xenditCustomerId, {
            phoneNumber: data.contactNo,
          })
        } catch (error) {
          logger.error('Failed to update Xendit customer profile', {
            userId: customer.id,
            xenditCustomerId: customer.customerProfile.xenditCustomerId,
            error,
          })
        }
      }
    }
    await customer.save()

    if (customer.customerProfile) {
      if (data.companyName !== undefined) {
        customer.customerProfile.companyName = data.companyName
      }
      if (data.defaultDeliveryMethod !== undefined) {
        customer.customerProfile.defaultDeliveryMethod = data.defaultDeliveryMethod
      }
      if (data.defaultPaymentMethod !== undefined) {
        customer.customerProfile.defaultPaymentMethod = data.defaultPaymentMethod
      }
      await customer.customerProfile.save()
    }

    if (
      data.addressLine !== undefined ||
      data.cityMunicipality !== undefined ||
      data.province !== undefined
    ) {
      if (customer.customerProfile?.defaultShippingAddressId) {
        await this.addressService.updateAddress(customer.customerProfile.defaultShippingAddressId, {
          addressLine: data.addressLine,
          cityMunicipality: data.cityMunicipality,
          province: data.province,
        })
      } else if (customer.customerProfile) {
        const address = await this.addressService.createAddress({
          userId: customer.id,
          countryId: 1, // Default to Philippines ID if not specified, should ideally be dynamic
          addressLine: data.addressLine || '',
          cityMunicipality: data.cityMunicipality || '',
          province: data.province || '',
          barangay: '',
          street: '',
          postalCode: '',
        })
        customer.customerProfile.defaultShippingAddressId = address.id
        await customer.customerProfile.save()
      }
    }

    await customer.load('customerProfile', (p) => p.preload('shippingAddress'))

    if (actor) {
      await this.audit.log(actor, {
        event: 'customer.updated',
        auditableType: 'User',
        auditableId: customer.id,
        oldValues,
        newValues: customer.toJSON(),
        ctx,
      })
    }

    return customer
  }

  async deleteCustomer(id: string, actor?: User, ctx?: HttpContext) {
    logger.info('Deleting customer with id', { id })
    const customer = await User.query()
      .where('id', id)
      .whereIn('user_type', [UserType.CUSTOMER, UserType.GUEST_CUSTOMER])
      .firstOrFail()

    const oldValues = customer.toJSON()

    await customer.softDelete()

    if (actor) {
      await this.audit.log(actor, {
        event: 'customer.deleted',
        auditableType: 'User',
        auditableId: customer.id,
        oldValues,
        ctx,
      })
    }
  }

  async getCustomerAddresses(userId: string) {
    logger.info('Fetching addresses for customer', { userId })
    await User.query()
      .where('id', userId)
      .whereIn('user_type', [UserType.CUSTOMER, UserType.GUEST_CUSTOMER])
      .firstOrFail()

    const addresses = await Address.query().where('userId', userId).preload('country')
    logger.info('retrieved customer addresses', { userId, count: addresses.length })
    return addresses
  }

  async createCustomerAddress(userId: string, data: AddressDto, actor?: User, ctx?: HttpContext) {
    logger.info('Creating address for customer', { userId, data })
    const customer = await User.query()
      .where('id', userId)
      .whereIn('user_type', [UserType.CUSTOMER, UserType.GUEST_CUSTOMER])
      .firstOrFail()

    const trx = await db.transaction()
    try {
      const address = await this.addressService.createAddress(data)
      address.useTransaction(trx)
      address.userId = userId
      await address.save()
      await trx.commit()

      logger.info('customer address created', { addressId: address.id })

      if (actor) {
        await this.audit.log(actor, {
          event: 'customer.address_added',
          auditableType: 'User',
          auditableId: customer.id,
          newValues: { address: address.toJSON() },
          ctx,
        })
      }

      return address
    } catch (error) {
      logger.error('Error creating customer address', { error })
      await trx.rollback()
      throw error
    }
  }

  async updateCustomerAddress(
    userId: string,
    addressId: string,
    data: AddressUpdateRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('Updating customer address', { userId, addressId, data })
    const oldAddress = await Address.query()
      .where('id', addressId)
      .where('userId', userId)
      .firstOrFail()
    const oldValues = oldAddress.toJSON()

    const updatedAddress = await this.addressService.updateAddress(addressId, data)

    if (actor) {
      await this.audit.log(actor, {
        event: 'customer.address_updated',
        auditableType: 'User',
        auditableId: userId,
        oldValues: { address: oldValues },
        newValues: { address: updatedAddress.toJSON() },
        ctx,
      })
    }

    return updatedAddress
  }

  async setDefaultShippingAddress(
    userId: string,
    addressId: string,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('Setting default shipping address', { userId, addressId })
    const customer = await User.query()
      .where('id', userId)
      .whereIn('user_type', [UserType.CUSTOMER, UserType.GUEST_CUSTOMER])
      .preload('customerProfile')
      .firstOrFail()

    await Address.query().where('id', addressId).where('userId', userId).firstOrFail()

    if (customer.customerProfile) {
      const oldValues = customer.customerProfile.toJSON()
      customer.customerProfile.defaultShippingAddressId = addressId
      await customer.customerProfile.save()

      if (actor) {
        await this.audit.log(actor, {
          event: 'customer.default_shipping_address_set',
          auditableType: 'User',
          auditableId: userId,
          oldValues: { customerProfile: oldValues },
          newValues: { customerProfile: customer.customerProfile.toJSON() },
          ctx,
        })
      }
    }

    logger.info('default shipping address set', { userId, addressId })
    return customer.customerProfile
  }

  async setDefaultBillingAddress(
    userId: string,
    addressId: string,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('Setting default billing address', { userId, addressId })
    const customer = await User.query()
      .where('id', userId)
      .whereIn('user_type', [UserType.CUSTOMER, UserType.GUEST_CUSTOMER])
      .preload('customerProfile')
      .firstOrFail()

    // Verify ownership before setting
    await Address.query().where('id', addressId).where('userId', userId).firstOrFail()

    if (customer.customerProfile) {
      const oldValues = customer.customerProfile.toJSON()
      customer.customerProfile.defaultBillingAddressId = addressId
      await customer.customerProfile.save()

      if (actor) {
        await this.audit.log(actor, {
          event: 'customer.default_billing_address_set',
          auditableType: 'User',
          auditableId: userId,
          oldValues: { customerProfile: oldValues },
          newValues: { customerProfile: customer.customerProfile.toJSON() },
          ctx,
        })
      }
    }

    logger.info('default billing address set', { userId, addressId })
    return customer.customerProfile
  }

  async deleteCustomerAddress(userId: string, addressId: string, actor?: User, ctx?: HttpContext) {
    logger.info('Deleting customer address', { userId, addressId })
    const customer = await User.query()
      .where('id', userId)
      .whereIn('user_type', [UserType.CUSTOMER, UserType.GUEST_CUSTOMER])
      .preload('customerProfile')
      .firstOrFail()

    await Address.query().where('id', addressId).where('userId', userId).firstOrFail()

    if (customer.customerProfile) {
      let profileUpdated = false
      const oldValues = customer.customerProfile.toJSON()

      if (customer.customerProfile.defaultShippingAddressId === addressId) {
        customer.customerProfile.defaultShippingAddressId = null
        profileUpdated = true
      }
      if (customer.customerProfile.defaultBillingAddressId === addressId) {
        customer.customerProfile.defaultBillingAddressId = null
        profileUpdated = true
      }

      if (profileUpdated) {
        await customer.customerProfile.save()
        if (actor) {
          await this.audit.log(actor, {
            event: 'customer.default_address_cleared',
            auditableType: 'User',
            auditableId: userId,
            oldValues: { customerProfile: oldValues },
            newValues: { customerProfile: customer.customerProfile.toJSON() },
            ctx,
          })
        }
      }
    }

    await this.addressService.deleteAddress(addressId, actor, ctx)
    logger.info('Customer address deleted successfully', { userId, addressId })
  }
}
