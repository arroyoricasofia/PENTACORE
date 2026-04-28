import { BaseSeeder } from '@adonisjs/lucid/seeders'
import { CustomerOrderFactory } from '#database/factories/customer_order_factory'
import { CustomerOrderItemFactory } from '#database/factories/customer_order_item_factory'
import { OrderStatusHistoryFactory } from '#database/factories/order_status_history_factory'
import { WarehouseReleaseQueueFactory } from '#database/factories/warehouse_release_queue_factory'
import { CountryFactory } from '#database/factories/country_factory'
import { AddressFactory } from '#database/factories/address_factory'
import { ReturnPolicyFactory } from '#database/factories/return_policy_factory'
import { CategoryFactory, categoryNames } from '#database/factories/category_factory'
import { SubCategoryFactory } from '#database/factories/sub_category_factory'
import { AttributeFactory } from '#database/factories/attribute_factory'
import { AttributeValueFactory } from '#database/factories/attribute_value_factory'
import Role from '#models/role'
import db from '@adonisjs/lucid/services/db'
import { UserFactory } from '#database/factories/user_factory'
import { SupplierFactory } from '#database/factories/supplier_factory'
import { WarehouseFactory } from '#database/factories/warehouse_factory'
import { ProductImageFactory } from '#database/factories/product_image_factory'
import { ProductFactory } from '#database/factories/product_factory'
import { VariationFactory } from '#database/factories/variation_factory'
import { WarehouseStockFactory } from '#database/factories/warehouse_stock_factory'
import WarehouseStock from '#models/warehouse_stock'
import { WarehouseStockBatchFactory } from '#database/factories/warehouse_stock_batch_factory'
import { BudgetingFactory } from '#database/factories/budgeting_factory'
import { AdjustmentFactory } from '#database/factories/adjustment_factory'
import { InventoryOrderFactory } from '#database/factories/inventory_order_factory'
import { InventoryOrderItemFactory } from '#database/factories/inventory_order_item_factory'
import { InventorySnapshotFactory } from '#database/factories/inventory_snapshot_factory'
import { InventorySnapshotItemFactory } from '#database/factories/inventory_snapshot_item_factory'
import { PhysicalCountReportFactory } from '#database/factories/physical_count_report_factory'
import { PhysicalCountReportItemFactory } from '#database/factories/physical_count_report_item_factory'
import { PhysicalCountVarianceFactory } from '#database/factories/physical_count_variance_factory'
import { StockMovementFactory } from '#database/factories/stock_movement_factory'
import { CustomerProfileFactory } from '#database/factories/customer_profile_factory'
import { PaymentApprovalFactory } from '#database/factories/payment_approval_factory'
import type Product from '#models/product'
import Permission from '#models/permission'
import Country from '#models/country'
import CustomerOrder from '#models/customer_order'
import {
  StockSourceType,
  CustomerOrderStatus,
  WarehouseReleaseQueueStatus,
  PermissionAction,
} from '@pentacore/models'
import { DateTime } from 'luxon'
import { randomUUID } from 'node:crypto'
import RootAdminSeeder from '#database/seeders/root_admin_seeder'

export default class MainSeeder extends BaseSeeder {
  async run() {
    // -------------------------------------------------------
    // 1. Geography
    // -------------------------------------------------------
    const philippines = await Country.updateOrCreate(
      { countryCode: 'PH' },
      {
        countryCode: 'PH',
        name: 'Philippines',
        officialName: 'Republic of the Philippines',
        phonePrefix: '+63',
        currency: 'PHP',
      }
    )

    const otherCountries = await Promise.all([
      CountryFactory.merge({ countryCode: 'US' }).create(),
      CountryFactory.merge({ countryCode: 'JP' }).create(),
      CountryFactory.merge({ countryCode: 'GB' }).create(),
      CountryFactory.merge({ countryCode: 'AU' }).create(),
    ])

    const countries = [philippines, ...otherCountries]

    const addresses = await Promise.all(
      Array.from({ length: 30 }, (_, i) =>
        AddressFactory.merge({
          countryId: countries[i % countries.length].id,
        }).create()
      )
    )

    // -------------------------------------------------------
    // 2. Roles & Permissions
    // -------------------------------------------------------

    const permissionNames = Array.from(new Set(Object.values(PermissionAction)))

    await db.table('permissions').insert(
      permissionNames.map((name) => ({
        name: name,
        created_at: new Date(),
      }))
    )
    const permissions = await Permission.all()

    const roles = await Promise.all([
      Role.create({ roleName: 'owner', rank: 100 }),
      Role.create({ roleName: 'admin', rank: 80 }),
      Role.create({ roleName: 'warehouse_manager', rank: 50 }),
      Role.create({ roleName: 'warehouse_staff', rank: 20 }),
    ])

    const ownerRole = roles[0]
    const adminRole = roles[1]
    const managerRole = roles[2]
    const staffRole = roles[3]

    // Owner and Admin get EVERYTHING
    const allPermIds = permissions.map((p) => p.id)
    await ownerRole.related('permissions').attach(allPermIds)
    await adminRole.related('permissions').attach(allPermIds)

    // Warehouse Manager gets inventory, warehouse, and supplier manage
    const managerPerms = permissions.filter(
      (p) =>
        p.name.includes('inventory') ||
        p.name.includes('warehouses') ||
        p.name.includes('products:read')
    )
    await managerRole.related('permissions').attach(managerPerms.map((p) => p.id))

    // Staff gets read access
    const staffPerms = permissions.filter((p) => p.name.includes('read'))
    await staffRole.related('permissions').attach(staffPerms.map((p) => p.id))

    // -------------------------------------------------------
    // 3. Users (20 staff, 15 customers) + Root
    // -------------------------------------------------------
    await new RootAdminSeeder(this.client).run(this.client)
    const adminUser = await UserFactory.apply('admin').create()
    const staffUsers = await UserFactory.createMany(20)
    const customerUsers = await UserFactory.apply('customer').createMany(15)
    const allUsers = [adminUser, ...staffUsers, ...customerUsers]

    // Attach roles to users
    for (const user of allUsers) {
      const role = roles[Math.floor(Math.random() * roles.length)]
      await user.related('roles').attach([role.id])
    }

    // -------------------------------------------------------
    // 4. Return Policies, Categories, SubCategories
    // -------------------------------------------------------
    const returnPolicies = await ReturnPolicyFactory.createMany(5)

    const categories = await Promise.all(
      categoryNames.map((name) =>
        CategoryFactory.merge({
          name,
          slug: name.toLowerCase().replace(/\s+/g, '-'),
        }).create()
      )
    )

    const subCategoryNames = [
      '3mm MDF Board',
      '6mm MDF Board',
      '9mm MDF Board',
      '12mm MDF Board',
      '18mm Particle Board',
      '25mm Particle Board',
      'Oak HDF Board',
      'Mahogany HDF Board',
      'Pine OSB Board',
      'Cedar OSB Board',
      '0.4mm Melamine Board',
      '1mm Melamine Board',
      '2mm Laminates',
      'Walnut Veneer Board',
      '3mm Laminates',
      'Cherry Veneer Board',
      'Blockboard A',
      'Blockboard B',
      'Hardboard Gloss',
      'Hardboard Matte',
      'White Acrylic Sheet',
      'Black Acrylic Sheet',
      'Birch MDF Board',
      'Eucalyptus MDF Board',
    ]

    const subCategories = await Promise.all(
      subCategoryNames.map((name, i) =>
        SubCategoryFactory.merge({
          name,
          slug: name.toLowerCase().replace(/\s+/g, '-'),
          categoryId: categories[i % categories.length].id,
        }).create()
      )
    )

    // -------------------------------------------------------
    // 5. Attributes & AttributeValues
    // -------------------------------------------------------
    const attributeData = [
      { name: 'Thickness', values: ['3mm', '6mm', '9mm', '12mm', '18mm', '25mm'] },
      { name: 'Size', values: ["4'x8'", "4'x4'", "2'x8'"] },
      { name: 'Grade', values: ['A', 'B', 'C', 'AA', 'AB'] },
      { name: 'Finish', values: ['Sanded', 'Unsanded', 'Primed', 'Painted'] },
      { name: 'Edge Type', values: ['0.4mm', '1mm', '2mm', '3mm'] },
      { name: 'Edge Color', values: ['White', 'Black', 'Walnut', 'Oak', 'Maple'] },
    ]

    const attributes = await Promise.all(
      attributeData.map((attr, i) =>
        AttributeFactory.merge({
          name: attr.name,
          categoryId: categories[i % categories.length].id,
        }).create()
      )
    )

    const attributeValues: Awaited<ReturnType<typeof AttributeValueFactory.create>>[] = []
    for (const [i, attributeDatum] of attributeData.entries()) {
      for (const value of attributeDatum.values) {
        const av = await AttributeValueFactory.merge({
          value,
          attributeId: attributes[i].id,
        }).create()
        attributeValues.push(av)
      }
    }

    // -------------------------------------------------------
    // 6. Warehouses (13 total) & Suppliers (13 total)
    // -------------------------------------------------------
    const warehouses = await Promise.all(
      addresses.slice(0, 13).map((a) => WarehouseFactory.merge({ addressId: a.id }).create())
    )

    const suppliers = await Promise.all(
      addresses.slice(13, 26).map((a) => SupplierFactory.merge({ addressId: a.id }).create())
    )

    // Assign staff to warehouses
    for (const warehouse of warehouses) {
      const staff = staffUsers.slice(0, 5)
      await warehouse.related('users').attach(staff.map((u) => u.id))
    }

    // -------------------------------------------------------
    // 7. Products (20 total), Images, Variations
    // -------------------------------------------------------
    const productData = [
      { name: 'MDF Board 4x8', categoryIndex: 0, subCategoryIndex: 0 },
      { name: 'MDF Board 4x4', categoryIndex: 0, subCategoryIndex: 1 },
      { name: 'MDF Board 2x8', categoryIndex: 0, subCategoryIndex: 2 },
      { name: 'MDF Board 12mm', categoryIndex: 0, subCategoryIndex: 3 },
      { name: 'Particle Board 18mm', categoryIndex: 1, subCategoryIndex: 4 },
      { name: 'Particle Board 25mm', categoryIndex: 1, subCategoryIndex: 5 },
      { name: 'Oak HDF Board Sheet', categoryIndex: 2, subCategoryIndex: 6 },
      { name: 'Mahogany HDF Board Sheet', categoryIndex: 2, subCategoryIndex: 7 },
      { name: 'Pine OSB Board Board', categoryIndex: 3, subCategoryIndex: 8 },
      { name: 'Cedar OSB Board Board', categoryIndex: 3, subCategoryIndex: 9 },
      { name: 'Melamine Board Edge Banding 0.4mm', categoryIndex: 6, subCategoryIndex: 10 },
      { name: 'Melamine Board Edge Banding 1mm', categoryIndex: 6, subCategoryIndex: 11 },
      { name: 'Laminates Edge Banding 2mm', categoryIndex: 8, subCategoryIndex: 12 },
      { name: 'Laminates Edge Banding 3mm', categoryIndex: 8, subCategoryIndex: 14 },
      { name: 'Walnut Veneer Edge', categoryIndex: 9, subCategoryIndex: 13 },
      { name: 'Cherry Veneer Edge', categoryIndex: 9, subCategoryIndex: 15 },
      { name: 'Blockboard Grade A', categoryIndex: 4, subCategoryIndex: 16 },
      { name: 'Blockboard Grade B', categoryIndex: 4, subCategoryIndex: 17 },
      { name: 'Birch MDF Board 18mm', categoryIndex: 1, subCategoryIndex: 22 },
      { name: 'Eucalyptus MDF Board 12mm', categoryIndex: 0, subCategoryIndex: 23 },
    ]

    const products: Product[] = []

    for (const [i, pd] of productData.entries()) {
      const category = categories[pd.categoryIndex]
      const subCategory = subCategories[pd.subCategoryIndex] ?? subCategories[0]

      const product = await ProductFactory.merge({
        name: pd.name,
        slug: pd.name.toLowerCase().replace(/\s+/g, '-'),
        categoryId: category.id,
        subCategoryId: subCategory.id,
        returnPolicyId: returnPolicies[i % returnPolicies.length].id,
      }).create()

      // Create images for product
      const images = await Promise.all(
        [1, 2, 3].map((order) =>
          ProductImageFactory.merge({ productId: product.id, order }).create()
        )
      )

      // Create variations for product
      const variations = await Promise.all(
        [0, 1].map((variationIndex) =>
          VariationFactory.merge({
            productId: product.id,
            imageId: images[0].id,
            name: `${pd.name} - Variant ${variationIndex + 1}`,
            sku: `VAR-${product.id}-${variationIndex + 1}`,
          }).create()
        )
      )

      // Set default variation and thumbnail
      product.defaultVariationId = variations[0].id
      product.thumbnailImageId = images[0].id
      await product.save()

      // Attach attribute values to variations
      for (const variation of variations) {
        const values = attributeValues.slice(0, 3)
        await variation.related('attributeValues').attach(values.map((v) => v.id))
      }

      // Create warehouse stocks
      for (const warehouse of warehouses) {
        for (const variation of variations) {
          const stock = await WarehouseStockFactory.merge({
            warehouseId: warehouse.id,
            variationId: variation.id,
          }).create()

          await WarehouseStockBatchFactory.merge({
            warehouseStockId: stock.id,
            supplierId: suppliers[0].id,
            sourceWarehouseId: null,
            sourceType: StockSourceType.SUPPLIER,
          }).create()
        }
      }

      // Stock movements
      await StockMovementFactory.merge({
        variationId: variations[0].id,
        warehouseId: warehouses[0].id,
      }).createMany(3)

      products.push(product)
    }

    // -------------------------------------------------------
    // 7.5 Artificial Stock Pressure (For Testing Filters)
    // -------------------------------------------------------
    // -------------------------------------------------------
    // 7.5 Artificial Stock Pressure (For Testing Filters)
    // -------------------------------------------------------
    // Ensure every warehouse has at least one item in each critical state
    for (const warehouse of warehouses) {
      const stocks = await WarehouseStock.query().where('warehouse_id', warehouse.id).limit(10)

      if (stocks.length < 4) continue

      // 1. Critical Stock Case
      stocks[0].good = 2
      stocks[0].semiDamaged = 0
      stocks[0].damaged = 0
      stocks[0].reserved = 0
      stocks[0].criticalLevel = 10
      stocks[0].lowStockLevel = 20
      stocks[0].isActive = true
      await stocks[0].save()

      // 2. Low Stock Case
      stocks[1].good = 15
      stocks[1].semiDamaged = 0
      stocks[1].damaged = 0
      stocks[1].reserved = 0
      stocks[1].criticalLevel = 5
      stocks[1].lowStockLevel = 25
      stocks[1].isActive = true
      await stocks[1].save()

      // 3. Needs Fulfillment Case (Backordered)
      // Result: 5 + 0 + 0 - 30 = -25 Available
      stocks[2].good = 5
      stocks[2].semiDamaged = 0
      stocks[2].damaged = 0
      stocks[2].reserved = 30
      stocks[2].criticalLevel = 5
      stocks[2].lowStockLevel = 15
      stocks[2].isActive = true
      await stocks[2].save()

      // 4. Out of Stock Case
      stocks[3].good = 0
      stocks[3].semiDamaged = 0
      stocks[3].damaged = 0
      stocks[3].reserved = 0
      stocks[3].criticalLevel = 1
      stocks[3].lowStockLevel = 5
      stocks[3].isActive = true
      await stocks[3].save()
    }

    // -------------------------------------------------------
    // 8. Customer Profiles
    // -------------------------------------------------------
    for (const customer of customerUsers) {
      await CustomerProfileFactory.merge({ userId: customer.id }).create()
    }

    // -------------------------------------------------------
    // 9. Budgeting & Inventory Orders (15 total)
    // -------------------------------------------------------
    await BudgetingFactory.createMany(15)

    for (let i = 0; i < 15; i++) {
      const warehouse = warehouses[i % warehouses.length]
      const creator = staffUsers[i % staffUsers.length]

      const inventoryOrder = await InventoryOrderFactory.merge({
        warehouseId: warehouse.id,
        createdBy: creator.id,
      }).create()

      await inventoryOrder.related('staff').attach([creator.id])

      const variationStocks = await warehouse.related('variationStocks').query()
      const variation = variationStocks.at(0)
      if (variation) {
        await InventoryOrderItemFactory.merge({
          inventoryOrderId: inventoryOrder.id,
          variationId: variation.id,
        }).create()
      }
    }

    // -------------------------------------------------------
    // 10. Adjustments (15 total)
    // -------------------------------------------------------
    for (let i = 0; i < 15; i++) {
      const warehouse = warehouses[i % warehouses.length]
      const creator = staffUsers[i % staffUsers.length]
      const supervisor = staffUsers[(i + 1) % staffUsers.length]

      await AdjustmentFactory.merge({
        warehouseId: warehouse.id,
        createdBy: creator.id,
        completedBy: creator.id,
        warehouseSupervisor: supervisor.id,
      }).create()
    }

    // -------------------------------------------------------
    // 11. Inventory Snapshots
    // -------------------------------------------------------
    for (const warehouse of warehouses) {
      const snapshot = await InventorySnapshotFactory.merge({
        warehouseId: warehouse.id,
      }).create()

      const warehouseVariations = await warehouse.related('variationStocks').query()
      for (const variation of warehouseVariations.slice(0, 5)) {
        await InventorySnapshotItemFactory.merge({
          snapshotId: snapshot.id,
          variationId: variation.id,
        }).create()
      }
    }

    // -------------------------------------------------------
    // 12. Physical Count Reports
    // -------------------------------------------------------
    for (const warehouse of warehouses) {
      const creator = staffUsers[0]
      const counter = staffUsers[1]

      const report = await PhysicalCountReportFactory.merge({
        warehouseId: warehouse.id,
        createdBy: creator.id,
        countedBy: counter.id,
      }).create()

      const variations = await warehouse.related('variationStocks').query()
      for (const variation of variations.slice(0, 5)) {
        await PhysicalCountReportItemFactory.merge({
          reportId: report.id,
          variationId: variation.id,
        }).create()

        await PhysicalCountVarianceFactory.merge({
          reportId: report.id,
          variationId: variation.id,
        }).create()
      }
    }

    const targetedCases = [
      { status: CustomerOrderStatus.FOR_PICKUP, queueStatus: null, count: 2 },
      { status: CustomerOrderStatus.FOR_DELIVERY, queueStatus: null, count: 2 },
      { status: CustomerOrderStatus.COMPLETED, queueStatus: null, count: 2 },
      {
        status: CustomerOrderStatus.FOR_PICKUP,
        queueStatus: WarehouseReleaseQueueStatus.PROCESSING,
        count: 3,
      },
      {
        status: CustomerOrderStatus.FOR_PICKUP,
        queueStatus: WarehouseReleaseQueueStatus.WAITING,
        count: 5,
      },
      { status: CustomerOrderStatus.CANCELLED, queueStatus: null, count: 1 },
      { status: CustomerOrderStatus.IN_TRANSIT, queueStatus: null, count: 1 },
      { status: CustomerOrderStatus.FOR_RETURN, queueStatus: null, count: 1 },
    ]

    for (const targetedCase of targetedCases) {
      for (let i = 0; i < targetedCase.count; i++) {
        // Pin queued items to the first warehouse to ensure a visible queue for testing
        const warehouse = targetedCase.queueStatus
          ? warehouses[0]
          : warehouses[i % warehouses.length]
        const customer = customerUsers[i % customerUsers.length]

        const order = await CustomerOrderFactory.merge({
          warehouseId: warehouse.id,
          userId: customer.id,
        }).create()

        // Add items
        const product = products[i % products.length]
        await CustomerOrderItemFactory.merge({
          orderId: order.id,
          variationId: product.defaultVariationId,
        }).createMany(Math.floor(Math.random() * 3) + 1)

        // Add status history
        const status = targetedCase.status || CustomerOrderStatus.PENDING
        await OrderStatusHistoryFactory.merge({
          orderId: order.id,
          status: status,
        }).create()

        // Add to queue if queueStatus provided
        if (targetedCase.queueStatus) {
          await WarehouseReleaseQueueFactory.merge({
            warehouseId: warehouse.id,
            customerOrderTrackingId: order.trackingIdNumber,
            status: targetedCase.queueStatus,
            startedAt:
              targetedCase.queueStatus === WarehouseReleaseQueueStatus.PROCESSING
                ? DateTime.now()
                : null,
          }).create()
        }
      }
    }

    // -------------------------------------------------------
    // 14. Manual Approvals Dummy Data
    // -------------------------------------------------------
    // 14a. Pending Customer Order Payments
    for (const targetedCase of targetedCases) {
      if (targetedCase.status === CustomerOrderStatus.PENDING_PAYMENT) {
        const pendingOrders = await CustomerOrder.query()
          .where('status', CustomerOrderStatus.PENDING_PAYMENT)
          .limit(3)

        for (const order of pendingOrders) {
          await PaymentApprovalFactory.apply('pending_customer_order')
            .merge({
              targetId: order.id,
              requestedByUserId: order.userId,
            })
            .create()
        }
      }
    }

    // 14b. Wallet Cash-In approvals from Webhook
    for (let i = 0; i < 5; i++) {
      const customer = customerUsers[i % customerUsers.length]
      await PaymentApprovalFactory.apply('pending_wallet_cash_in')
        .merge({
          targetId: `topup-${randomUUID()}`,
          requestedByUserId: customer.id,
          metadata: {
            userId: customer.id,
            amount: (i + 1) * 500, // 500, 1000, 1500...
            referenceId: `topup-${randomUUID()}`,
            type: 'WALLET_TOPUP',
          },
        })
        .create()
    }

    console.log('Database seeded successfully!')
  }
}
