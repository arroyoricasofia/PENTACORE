import logger from '@adonisjs/core/services/logger'
import Product from '#models/product'
import drive from '@adonisjs/drive/services/main'
import AuditService from '#services/audit_service'
import type User from '#models/user'
import type { HttpContext } from '@adonisjs/core/http'
import { inject } from '@adonisjs/core'

@inject()
export default class ProductImagesService {
  constructor(protected audit: AuditService) {}

  async setDefaultImage(productId: number, imageId: number) {
    logger.info('setting default image for product', { productId, imageId })

    const product = await Product.query().where('id', productId).firstOrFail()

    const image = await product.related('images').query().where('id', imageId).firstOrFail()

    product.thumbnailImageId = image.id
    await product.save()

    logger.info('Default image set successfully', { productId, imageId })
    return { message: 'Default image set successfully' }
  }

  async deleteImage(productId: number, imageId: number, actor?: User, ctx?: HttpContext) {
    logger.info('deleting image from product', { productId, imageId })

    const product = await Product.query().where('id', productId).firstOrFail()

    const image = await product.related('images').query().where('id', imageId).firstOrFail()
    const oldValues = image.toJSON()

    if (product.thumbnailImageId === image.id) {
      throw Error('Cannot delete the default thumbnail image of the product')
    }

    // Only delete local files — skip external URLs (e.g. seeded picsum URLs)
    if (image.imageUrl.startsWith('/uploads/')) {
      const diskPath = image.imageUrl.replace(/^\/uploads\//, '')
      await drive.use('fs').delete(diskPath)
    }

    await image.delete()

    logger.info('Image deleted successfully from product', { productId, imageId })

    if (actor) {
      await this.audit.log(actor, {
        event: 'product_image.deleted',
        auditableType: 'ProductImage',
        auditableId: image.id.toString(),
        oldValues,
        ctx,
      })
    }

    return { message: 'Image deleted successfully from product' }
  }

  async addImage(productId: number, imageUrl: string) {
    logger.info('adding image to product', { productId })

    const product = await Product.query().where('id', productId).firstOrFail()
    const maxOrderImage = await product.related('images').query().orderBy('order', 'desc').first()

    const newOrder = maxOrderImage ? maxOrderImage.order + 1 : 0
    const newImage = await product.related('images').create({
      order: newOrder,
      imageUrl: imageUrl,
    })

    logger.info('Image added successfully to product', { productId, imageId: newImage.id })
    return newImage
  }
}
