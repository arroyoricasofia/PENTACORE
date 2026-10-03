import Product from '#models/product'
import Variation from '#models/variation'
import WarehousePrice from '#models/warehouse_price'
import Category from '#models/category'
import SubCategory from '#models/sub_category'
import Attribute from '#models/attribute'
import AttributeValue from '#models/attribute_value'
import File from '#models/file'
import Warehouse from '#models/warehouse'
import WarehouseStockBatch from '#models/warehouse_stock_batch'
import { StockSourceType, FileType, FileResourceType, ProductType } from '@pentacore/models'
import WarehouseStock from '#models/warehouse_stock'
import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'

/**
 * Derive a MIME type from a file extension.
 */
function inferMimeType(filePath: string): string {
  const ext = path.extname(filePath).toLowerCase()
  switch (ext) {
    case '.jpg':
    case '.jpeg':
      return 'image/jpeg'
    case '.png':
      return 'image/png'
    case '.gif':
      return 'image/gif'
    case '.webp':
      return 'image/webp'
    case '.svg':
      return 'image/svg+xml'
    default:
      return 'application/octet-stream'
  }
}

/**
 * Read a file from the local uploads directory, returning its byte size and
 * SHA-256 checksum. Returns nulls if the file cannot be read (e.g. not found).
 *
 * @param imageUrl  The URL path stored in the JSON, e.g. "/uploads/products/..."
 */
async function getFileMetadata(
  imageUrl: string
): Promise<{ size: number | null; checksum: string | null }> {
  try {
    // process.cwd() is the backend/api directory at runtime; uploads/ lives there.
    const absolutePath = path.join(process.cwd(), imageUrl)
    const stat = await fs.promises.stat(absolutePath)
    const buffer = await fs.promises.readFile(absolutePath)
    const checksum = createHash('sha256').update(buffer).digest('hex')
    return { size: stat.size, checksum }
  } catch {
    // File not present on this machine (e.g. CI) — non-fatal, leave as null.
    return { size: null, checksum: null }
  }
}

export class ProductSeederHelper {
  public static async seed(jsonData: any[]) {
    const warehouses = await Warehouse.all()

    for (const item of jsonData) {
      // 1. Find Category & SubCategory
      const category = await Category.findBy('name', item.category)
      if (!category) {
        console.error(
          `[ProductSeeder] Category not found: "${item.category}" (product: ${item.name})`
        )
        continue
      }

      let subCategory = null
      if (item.subCategory) {
        subCategory = await SubCategory.query()
          .where('name', item.subCategory)
          .where('categoryId', category.id)
          .first()

        if (!subCategory) {
          console.error(
            `[ProductSeeder] SubCategory not found: "${item.subCategory}" in category "${item.category}" (product: ${item.name})`
          )
          continue
        }
      }

      // 2. Create/Update Product
      const product = await Product.updateOrCreate(
        { name: item.name },
        {
          name: item.name,
          slug: item.slug || item.name.toLowerCase().replace(/\s+/g, '-'),
          description: item.description,
          categoryId: category.id,
          subCategoryId: subCategory?.id ?? null,
          type: item.type || 'fast moving',
          increment: item.increment ?? 1,
        }
      )

      // 3. Handle Product Images
      const imageByKey = new Map<string, File>()

      const imageItems = Array.isArray(item.images) ? item.images : []

      if (imageItems.length > 0) {
        for (const [index, imageItem] of imageItems.entries()) {
          // Strip the leading '/uploads/' prefix to get the key — the path
          // relative to the drive root, e.g. "products/boards/.../white.jpg".
          // getPathOnDisk() on the File model returns the key as-is when it
          // contains a slash, so this is consistent with how real uploads work.
          const key = imageItem.imageUrl.replace(/^\/uploads\//, '')
          const originalFilename = path.basename(imageItem.imageUrl)
          const mimeType = inferMimeType(imageItem.imageUrl)
          const { size, checksum } = await getFileMetadata(imageItem.imageUrl)

          const productImage = await File.updateOrCreate(
            {
              // Match on the stable key, not the URL, to avoid duplicates if
              // the URL format ever changes.
              resourceType: FileResourceType.PRODUCT,
              resourceId: String(product.id),
              key,
            },
            {
              resourceType: FileResourceType.PRODUCT,
              resourceId: String(product.id),
              fileType: FileType.IMAGE,
              url: imageItem.imageUrl,
              disk: 'fs',
              key,
              visibility: 'public',
              originalFilename,
              mimeType,
              size,
              checksum,
              sortOrder: imageItem.order ?? index + 1,
            }
          )

          imageByKey.set(imageItem.key, productImage)
        }

        const thumbnail = imageByKey.get(item.thumbnailImageKey) ?? imageByKey.values().next().value

        if (thumbnail) {
          product.thumbnailFileId = thumbnail.id
          await product.save()
        }
      } else {
        // No images provided — store a placeholder record.
        // Placeholder is an external URL so size/checksum cannot be computed.
        const placeholderUrl = `https://placehold.co/600x400?text=${encodeURIComponent(item.name)}`
        const image = await File.updateOrCreate(
          {
            resourceType: FileResourceType.PRODUCT,
            resourceId: String(product.id),
            url: placeholderUrl,
          },
          {
            resourceType: FileResourceType.PRODUCT,
            resourceId: String(product.id),
            url: placeholderUrl,
            fileType: FileType.IMAGE,
            disk: 'fs',
            visibility: 'public',
            sortOrder: 1,
          }
        )

        imageByKey.set('main', image)
        product.thumbnailFileId = image.id
        await product.save()
      }

      // 4. Process Variations
      let firstVariationId: number | null = null
      for (const varItem of item.variations) {
        const variation = await Variation.updateOrCreate(
          { sku: varItem.sku },
          {
            productId: product.id,
            name: varItem.name,
            sku: varItem.sku,
            srp: varItem.srp || varItem.price,
            // Unknown acquisition cost remains NULL until a supplier quote is recorded.
            buyingPrice: Number(varItem.buyingPrice) > 0 ? Number(varItem.buyingPrice) : null,
            imageId: varItem.imageKey
              ? (imageByKey.get(varItem.imageKey)?.id ?? null)
              : product.thumbnailFileId,
            isAvailable: true,
          }
        )

        if (!firstVariationId) {
          firstVariationId = variation.id
        }

        // 5. Link Attributes
        if (varItem.attributes) {
          const attributeValueIds: number[] = []
          for (const [attrName, attrValue] of Object.entries(varItem.attributes)) {
            const attribute = await Attribute.query()
              .where('name', attrName)
              .where('categoryId', category.id)
              .first()

            if (attribute) {
              const value = await AttributeValue.query()
                .where('attributeId', attribute.id)
                .where('value', String(attrValue))
                .first()

              if (value) attributeValueIds.push(value.id)
            }
          }
          await variation.related('attributeValues').sync(attributeValueIds)
        }

        // 6. Initialize Warehouse Stock
        const isSlowMoving = product.type === ProductType.SLOW
        for (const warehouse of warehouses) {
          const stock = await WarehouseStock.updateOrCreate(
            { warehouseId: warehouse.id, variationId: variation.id },
            {
              warehouseId: warehouse.id,
              variationId: variation.id,
              isActive: true,
              good: 100,
              semiDamaged: 0,
              damaged: 0,
              reserved: 0,
              criticalLevel: isSlowMoving ? 0 : 10,
              lowStockLevel: isSlowMoving ? 0 : 25,
              bufferStock: 15,
            }
          )

          // Create an initial batch if none exists
          const existingBatch = await WarehouseStockBatch.query()
            .where('warehouseStockId', stock.id)
            .first()

          if (!existingBatch) {
            await WarehouseStockBatch.create({
              warehouseStockId: stock.id,
              sourceType: StockSourceType.SUPPLIER,
              lotNumber: 'INITIAL-SEED',
              good: 100,
              semiDamaged: 0,
              damaged: 0,
            })
          }

          // Initialize Warehouse Price (Cavite is 50 PHP more expensive than Bulacan/base)
          let customPrice = varItem.price
          if (warehouse.name === 'Cavite Warehouse') {
            customPrice = varItem.price + 50
          } else if (warehouse.name === 'Bulacan Warehouse') {
            customPrice = varItem.price
          }

          await WarehousePrice.updateOrCreate(
            { warehouseId: warehouse.id, variationId: variation.id },
            {
              warehouseId: warehouse.id,
              variationId: variation.id,
              price: customPrice,
            }
          )
        }
      }

      // 7. Set Default Variation
      if (firstVariationId) {
        product.defaultVariationId = firstVariationId
        await product.save()
      }
    }
  }
}
