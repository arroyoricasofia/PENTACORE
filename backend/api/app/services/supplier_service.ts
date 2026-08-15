import Supplier from '#models/supplier'
import logger from '@adonisjs/core/services/logger'
import type {
  CreateSupplierRequest,
  SuppliersIndexRequest,
  UpdateSupplierRequest,
} from '@pentacore/validators'
import { AddressService } from '#services/address_service'
import { inject } from '@adonisjs/core'
import db from '@adonisjs/lucid/services/db'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import { PurchaseOrderType } from '@pentacore/models'

@inject()
export default class SupplerService {
  constructor(
    protected address: AddressService,
    protected audit: AuditService
  ) {}
  public async getSuppliers(request: SuppliersIndexRequest) {
    logger.info(`Fetching suppliers`, request)

    const suppliers = Supplier.query().preload('address', (a) => {
      a.preload('country')
    })

    if (request.includeDeleted) {
      suppliers.withScopes((s) => s.ignoreDeleted())
    }

    if (request.type) {
      suppliers.where('purchase_type', request.type)
    }

    if (request.query) {
      const q = `%${request.query.trim()}%`
      suppliers.where((subQuery) => {
        subQuery.whereILike('name', q).orWhereILike('email', q).orWhereILike('phone_number', q)
      })
    }

    const paginatedSuppliers = await suppliers.paginate(request.page, 10)

    logger.info('retrieved suppliers', suppliers)
    return paginatedSuppliers
  }

  public async getSuppliersNames({ type }: { type?: PurchaseOrderType }) {
    logger.info(`Fetching suppliersNames`)

    const query = Supplier.query().select('id', 'name', 'purchase_type')

    if (type) {
      query.where('purchase_type', type)
    }

    const suppliers = await query

    logger.info('Successfully retrieved suppliers names')
    return suppliers
  }

  public async getSupplierById(id: string) {
    logger.info('Fetching supplier with id', { id })
    const supplier = await Supplier.query()
      .where('id', id)
      .preload('address', (a) => {
        a.preload('country')
      })
      .firstOrFail()

    logger.info('retrieved supplier', supplier)
    return supplier
  }

  public async createSupplier(request: CreateSupplierRequest, actor?: User, ctx?: HttpContext) {
    logger.info('Creating supplier with data', request)
    const trx = await db.transaction()
    try {
      const supplier = await Supplier.create(
        {
          name: request.name,
          email: request.email,
          phoneNumber: request.phoneNumber,
          purchaseType: request.type,
        },
        { client: trx }
      )

      if (request.address) {
        logger.info('Creating supplier with address', request.address)
        const address = await this.address.createAddress(request.address)

        supplier.useTransaction(trx).addressId = address.id
      }

      await supplier.save()
      await trx.commit()

      if (actor) {
        await this.audit.log(actor, {
          event: 'supplier.created',
          auditableType: 'Supplier',
          auditableId: supplier.id,
          newValues: supplier.toJSON(),
          ctx,
        })
      }

      return supplier
    } catch (error) {
      logger.error('Error creating supplier', { error })
      await trx.rollback()
      throw error
    }
  }

  public async updateSupplier(
    id: string,
    request: UpdateSupplierRequest,
    actor?: User,
    ctx?: HttpContext
  ) {
    logger.info('Updating supplier with data', { id, request })
    const supplier = await Supplier.findOrFail(id)
    const oldValues = supplier.toJSON()
    const trx = await db.transaction()

    try {
      supplier.merge({
        name: request.name,
        email: request.email,
      })

      if (request.type) {
        supplier.purchaseType = request.type
      }

      if (request.phoneNumber) {
        supplier.phoneNumber = request.phoneNumber
      }

      if (request.address) {
        logger.info('Updating supplier address', request.address)
        let address
        if (supplier.addressId) {
          await this.address.updateAddress(supplier.addressId, request.address)
        } else {
          address = await this.address.createAddress(request.address)
          supplier.addressId = address.id
        }
      }
      await supplier.save()
      await trx.commit()

      if (actor) {
        await this.audit.log(actor, {
          event: 'supplier.updated',
          auditableType: 'Supplier',
          auditableId: supplier.id,
          oldValues,
          newValues: supplier.toJSON(),
          ctx,
        })
      }

      return supplier
    } catch (error) {
      logger.error('Error updating supplier', { error })
      await trx.rollback()
      throw error
    }
  }

  public async deleteSupplier(id: number, actor?: User, ctx?: HttpContext) {
    logger.info('Deleting supplier with id', { id })

    const supplier = await Supplier.findOrFail(id)
    const oldValues = supplier.toJSON()
    await supplier.softDelete()

    if (actor) {
      await this.audit.log(actor, {
        event: 'supplier.deleted',
        auditableType: 'Supplier',
        auditableId: supplier.id,
        oldValues,
        ctx,
      })
    }
  }
}
