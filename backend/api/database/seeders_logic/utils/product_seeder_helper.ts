import Product from '#models/product'
import Variation from '#models/variation'
import Category from '#models/category'
import SubCategory from '#models/sub_category'
import Attribute from '#models/attribute'
import AttributeValue from '#models/attribute_value'
import File from '#models/file'
import Warehouse from '#models/warehouse'
import WarehouseStockBatch from '#models/warehouse_stock_batch'
import { StockSourceType, FileType, FileResourceType } from '@pentacore/models'
import WarehouseStock from '#models/warehouse_stock'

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
          const productImage = await File.updateOrCreate(
            {
              resourceType: FileResourceType.PRODUCT,
              resourceId: String(product.id),
              url: imageItem.imageUrl,
            },
            {
              resourceType: FileResourceType.PRODUCT,
              resourceId: String(product.id),
              url: imageItem.imageUrl,
              fileType: FileType.IMAGE,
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
        const image = await File.updateOrCreate(
          {
            resourceType: FileResourceType.PRODUCT,
            resourceId: String(product.id),
            url: `https://placehold.co/600x400?text=${encodeURIComponent(item.name)}`,
          },
          {
            resourceType: FileResourceType.PRODUCT,
            resourceId: String(product.id),
            url: `https://placehold.co/600x400?text=${encodeURIComponent(item.name)}`,
            fileType: FileType.IMAGE,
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
            price: varItem.price,
            srp: varItem.srp || varItem.price,
            buyingPrice: varItem.buyingPrice || 0,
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
              criticalLevel: 10,
              lowStockLevel: 25,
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
