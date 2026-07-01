import logger from '@adonisjs/core/services/logger'
import Product from '#models/product'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'
import File from '#models/file'
import { FilesService } from '#services/files_service'
import { FileResourceType } from '@pentacore/models'

@inject()
export default class ProductImagesService {
  constructor(
    protected audit: AuditService,
    protected filesService: FilesService
  ) {}

  async setDefaultImage(productId: number, fileId: string) {
    logger.info('setting default image for product', { productId, fileId })

    const product = await Product.query().where('id', productId).firstOrFail()

    // Find the file to verify it exists and is for this product
    const file = await File.query()
      .where('id', fileId)
      .where('resourceType', FileResourceType.PRODUCT)
      .where('resourceId', String(productId))
      .firstOrFail()

    // Set isDefault = true for this file, false for other files of this product
    await File.query()
      .where('resourceType', FileResourceType.PRODUCT)
      .where('resourceId', String(productId))
      .update({ isDefault: false })

    file.isDefault = true
    await file.save()

    product.thumbnailFileId = file.id
    await product.save()

    logger.info('Default image set successfully', { productId, fileId })
    return { message: 'Default image set successfully' }
  }

  async deleteImage(productId: number, fileId: string, actor?: User, ctx?: HttpContext) {
    logger.info('deleting image from product', { productId, fileId })

    const product = await Product.query().where('id', productId).firstOrFail()

    // Find file
    const file = await File.query()
      .where('id', fileId)
      .where('resourceType', FileResourceType.PRODUCT)
      .where('resourceId', String(productId))
      .firstOrFail()

    const oldValues = file.toJSON()

    if (product.thumbnailFileId === file.id) {
      throw Error('Cannot delete the default thumbnail image of the product')
    }

    await this.filesService.deleteFile(file.id)

    logger.info('Image deleted successfully from product', { productId, fileId })

    if (actor) {
      await this.audit.log(actor, {
        event: 'product_image.deleted',
        auditableType: 'ProductImage', // Keep the same event name for audit log compatibility
        auditableId: file.id,
        oldValues,
        ctx,
      })
    }

    return { message: 'Image deleted successfully from product' }
  }
}
