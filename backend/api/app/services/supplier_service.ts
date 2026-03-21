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

@inject()
export default class SupplerService {
  constructor(protected address: AddressService) {}
  public async getSuppliers(request: SuppliersIndexRequest) {
    logger.info(`Fetching suppliers`, request)

    const suppliers = Supplier.query().preload('address', (a) => {
      a.preload('country')
      a.preload('province')
      a.preload('city')
    })

    if (request.includeDeleted) {
      suppliers.withScopes((s) => s.ignoreDeleted())
    }

    const paginatedSuppliers = await suppliers.paginate(request.page, 10)

    logger.info('retrieved suppliers', suppliers)
    return paginatedSuppliers
  }

  public async getSuppliersNames() {
    logger.info(`Fetching suppliersNames`)

    const suppliers = await Supplier.query().select('id', 'name')

    logger.info('Successfully retrieved suppliers names')
    return suppliers
  }

  public async getSupplierById(id: string) {
    logger.info('Fetching supplier with id', { id })
    const supplier = await Supplier.query()
      .where('id', id)
      .preload('address', (a) => {
        a.preload('country')
        a.preload('province')
        a.preload('city')
      })
      .firstOrFail()

    logger.info('retrieved supplier', supplier)
    return supplier
  }

  public async createSupplier(request: CreateSupplierRequest) {
    logger.info('Creating supplier with data', request)
    const trx = await db.transaction()
    try {
      const supplier = await Supplier.create(
        {
          name: request.name,
          email: request.email,
          phoneNumber: request.phoneNumber,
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
      return supplier
    } catch (error) {
      logger.error('Error creating supplier', { error })
      await trx.rollback()
      throw error
    }
  }

  public async updateSupplier(id: string, request: UpdateSupplierRequest) {
    logger.info('Updating supplier with data', { id, request })
    const supplier = await Supplier.findOrFail(id)
    const trx = await db.transaction()

    try {
      supplier.merge({
        name: request.name,
        email: request.email,
        phoneNumber: request.phoneNumber,
      })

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
      return supplier
    } catch (error) {
      logger.error('Error updating supplier', { error })
      await trx.rollback()
      throw error
    }
  }

  public async deleteSupplier(id: number) {
    logger.info('Deleting supplier with id', { id })

    const supplier = await Supplier.findOrFail(id)
    await supplier.softDelete()
  }
}
