import logger from '@adonisjs/core/services/logger'
import db from '@adonisjs/lucid/services/db'
import User from '#models/user'
import { UserType, DeliveryMethod, PaymentMethod } from '@pentacore/models'
import { randomUUID } from 'node:crypto'
import {
  type GuestCustomerCreateRequest,
  type GuestCustomerUpdateRequest,
  type GuestCustomerIndexRequest,
} from '@pentacore/validators'
import { toError } from '#helpers/to_error'
import AuditService from '#services/audit_service'
import { inject } from '@adonisjs/core'
import type { HttpContext } from '@adonisjs/core/http'

@inject()
export class GuestCustomersService {
  constructor(protected audit: AuditService) {}
  async index(payload: GuestCustomerIndexRequest) {
    logger.info('Retrieving guest customers list')

    const query = User.query()
      .withScopes((scopes) => scopes.ignoreDeleted)
      .preload('customerProfile', (q) => {
        q.preload('shippingAddress')
      })
      .preload('customerSocials')
      .preload('customerProductDiscounts')
      .select('id', 'first_name', 'last_name', 'email', 'contact_no')
      .where('userType', UserType.GUEST_CUSTOMER)

    if (payload.query) {
      query.where((q) => {
        q.whereILike('first_name', `%${payload.query}%`)
          .orWhereILike('last_name', `%${payload.query}%`)
          .orWhereILike('contact_no', `%${payload.query}%`)
      })
    }

    query.orderBy('created_at', 'desc')

    return await query.paginate(payload.page, payload.pageSize)
  }

  async store(payload: GuestCustomerCreateRequest, actor?: User, ctx?: HttpContext) {
    logger.info('Creating new guest customer', { payload })

    // If email is an empty string from frontend, treat it as undefined to trigger fallback
    const emailToUse = payload.email && payload.email.trim() !== '' ? payload.email : undefined
    const userEmail = emailToUse || `guest_${randomUUID()}@noreply.com`

    // Pre-check if email exists to provide a better error message or reuse existing guest
    if (emailToUse) {
      const existingUser = await User.query().where('email', emailToUse).first()
      if (existingUser) {
        if (existingUser.userType === UserType.GUEST_CUSTOMER) {
          logger.info('Reusing existing guest customer record for email', {
            email: emailToUse,
            userId: existingUser.id,
          })
          if (existingUser.deletedAt) {
            existingUser.deletedAt = null
          }
          existingUser.isActive = true
          if (payload.contactNo && !existingUser.contactNo) {
            existingUser.contactNo = payload.contactNo
          }
          if (payload.firstName) existingUser.firstName = payload.firstName
          if (payload.lastName) existingUser.lastName = payload.lastName
          await existingUser.save()
          await existingUser.load('customerSocials')
          await existingUser.load('customerProfile', (p) => p.preload('shippingAddress'))
          return existingUser
        }

        logger.warn('Attempted to create guest customer with existing registered user email', {
          email: emailToUse,
        })
        const duplicateEmailError = new Error(
          'A registered customer already exists with this email address. Please select them directly instead of creating a guest.'
        ) as Error & {
          code?: string
        }
        duplicateEmailError.code = 'E_REGISTERED_CUSTOMER_EXISTS'
        throw duplicateEmailError
      }
    }

    try {
      return await db.transaction(async (trx) => {
        logger.info('Starting transaction for guest customer creation')
        const user = new User()
        user.useTransaction(trx)
        user.fill({
          firstName: payload.firstName,
          lastName: payload.lastName,
          contactNo: payload.contactNo || null,
          email: userEmail,
          password: null,
          userType: UserType.GUEST_CUSTOMER,
          isEmailVerified: false,
          isActive: true,
        })
        await user.save()

        logger.info('Successfully saved user, creating profile...', { userId: user.id })

        // Create the profile with company name if provided
        // Using defaults for non-nullable methods as migrations have them notNullable
        const profile = await user.related('customerProfile').create({
          companyName: payload.companyName || null,
          defaultDeliveryMethod: DeliveryMethod.PICKUP,
          defaultPaymentMethod: PaymentMethod.BANK_DEPOSIT,
        })

        // Create default address if provided and link it to the profile
        if (payload.addressLine || payload.cityMunicipality) {
          logger.info('Creating address for guest customer...', { userId: user.id })
          const address = await user
            .useTransaction(trx)
            .related('addresses')
            .create({
              addressLine: payload.addressLine || '',
              barangay: '',
              cityMunicipality: payload.cityMunicipality || '',
              province: payload.province || '',
              countryId: 1, // Default PH mapping
              street: '',
              postalCode: '0000',
            })
          profile.defaultShippingAddressId = address.id
          profile.defaultBillingAddressId = address.id
          await profile.useTransaction(trx).save()
        }

        if (payload.socials && payload.socials.length > 0) {
          logger.info('Creating socials for guest customer...', { userId: user.id })
          await user.useTransaction(trx).related('customerSocials').createMany(payload.socials)
        }

        logger.info('Loading relations for return object...')
        await user.load('customerSocials')
        await user.load('customerProfile', (p) => p.preload('shippingAddress'))

        logger.info('Successfully created guest customer', { userId: user.id })

        if (actor) {
          await this.audit.log(actor, {
            event: 'customer.guest_created',
            auditableType: 'User',
            auditableId: user.id.toString(),
            newValues: user.toJSON(),
            ctx,
          })
        }

        return user
      })
    } catch (error: unknown) {
      const parsedError = toError(error) as Error & { code?: string }

      logger.error('Failed to create guest customer', {
        error: parsedError.message,
        code: parsedError.code,
        stack: parsedError.stack,
        payload,
      })
      throw error // Re-throw to let the controller handle it
    }
  }

  async update(id: string, payload: GuestCustomerUpdateRequest, actor?: User, ctx?: HttpContext) {
    logger.info(`Updating guest customer id: ${id}`)

    return await db.transaction(async (trx) => {
      const user = await User.findOrFail(id, { client: trx })
      const oldValues = user.toJSON()

      if (payload.firstName !== undefined) user.firstName = payload.firstName
      if (payload.lastName !== undefined) user.lastName = payload.lastName
      if (payload.email !== undefined && payload.email.trim() !== '') {
        const newEmail = payload.email.trim()
        if (newEmail !== user.email) {
          const emailOwner = await User.query({ client: trx })
            .where('email', newEmail)
            .whereNot('id', user.id)
            .first()

          if (emailOwner) {
            const isGuest = emailOwner.userType === UserType.GUEST_CUSTOMER
            const err = new Error(
              isGuest
                ? 'Another guest customer is already using this email address.'
                : 'A registered customer already exists with this email address.'
            ) as Error & { code?: string }
            err.code = 'E_DUPLICATE_EMAIL'
            throw err
          }
          user.email = newEmail
        }
      }
      if (payload.contactNo !== undefined) user.contactNo = payload.contactNo || null

      await user.save()

      await user.load('customerSocials')
      await user.load('customerProfile')

      logger.info('Successfully updated guest customer', { userId: user.id })

      if (actor) {
        await this.audit.log(actor, {
          event: 'customer.guest_updated',
          auditableType: 'User',
          auditableId: user.id.toString(),
          oldValues,
          newValues: user.toJSON(),
          ctx,
        })
      }

      return user
    })
  }

  async show(id: string) {
    logger.info(`Retrieving guest customer id: ${id}`)

    const user = await User.query()
      .where('id', id)
      .where('userType', UserType.GUEST_CUSTOMER)
      .preload('customerProfile', (p) => p.preload('shippingAddress'))
      .preload('customerSocials')
      .preload('customerProductDiscounts')
      .firstOrFail()

    logger.info(`Successfully retrieved guest customer id: ${id}`)
    return user
  }

  async destroy(id: string, actor?: User, ctx?: HttpContext) {
    logger.info(`Deleting guest customer id: ${id}`)

    const user = await User.query()
      .where('id', id)
      .where('userType', UserType.GUEST_CUSTOMER)
      .firstOrFail()

    const oldValues = user.toJSON()
    await user.softDelete()
    logger.info(`Successfully deleted guest customer id: ${id}`)

    if (actor) {
      await this.audit.log(actor, {
        event: 'customer.guest_deleted',
        auditableType: 'User',
        auditableId: user.id.toString(),
        oldValues,
        ctx,
      })
    }
  }
}
