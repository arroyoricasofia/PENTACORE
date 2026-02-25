/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

import router from '@adonisjs/core/services/router'

const AuthController = () => import('#controllers/auth_controller')
router.post('/register', [AuthController, 'register'])
router.post('/login', [AuthController, 'login'])
router.post('/logout', [AuthController, 'logout'])

// social auth
router.get('/:provider/redirect', [AuthController, 'redirect'])
router.get('/:provider/callback', [AuthController, 'callback'])

const WarehousesController = () => import('#controllers/warehouses_controller')
router.resource('warehouses', WarehousesController).apiOnly()
router.patch('warehouses/:id/assign', [WarehousesController, 'assignStaff'])
router.patch('warehouses/:id/restore', [WarehousesController, 'restore'])
router.patch('warehouses/:id/toggle-status', [WarehousesController, 'toggleStatus'])

const CategoriesController = () => import('#controllers/categories_controller')
router.resource('categories', CategoriesController).apiOnly().except(['update'])
router.patch('categories/:id/updateName', [CategoriesController, 'updateName'])
router.patch('categories/:id/updateReturnPolicy', [CategoriesController, 'updateReturnPolicy'])
router.patch('categories/:id/restore', [CategoriesController, 'restore'])

const SubCategoriesController = () => import('#controllers/sub_categories_controller')
router.resource('categories.sub-categories', SubCategoriesController).apiOnly().except(['show'])

const AttributesController = () => import('#controllers/attributes_controller')
router.resource('categories.attributes', AttributesController).apiOnly().except(['index', 'show'])

const AttributeValuesController = () => import('#controllers/attribute_values_controller')
router
  .resource('categories.attributes.values', AttributeValuesController)
  .apiOnly()
  .except(['show'])

const ReturnPoliciesController = () => import('#controllers/return_policies_controller')
router.resource('return-policies', ReturnPoliciesController).apiOnly()

const ProductsController = () => import('#controllers/products_controller')
router.resource('products', ProductsController).apiOnly()
router.patch('products/:id/restore', [ProductsController, 'restore'])
router.patch('products/:id/associate-variation/:variation_Id', [
  ProductsController,
  'updateAssociatedVariation',
])

const ProductImagesController = () => import('#controllers/product_images_controller')
router.resource('products.images', ProductImagesController).apiOnly().only(['store', 'destroy'])
router.patch('products/:product_id/images/:Id/default', [
  ProductImagesController,
  'setDefaultImage',
])
router.post('products/images/upload', [ProductImagesController, 'upload'])

const VariationsController = () => import('#controllers/variations_controller')
router.resource('products.variations', VariationsController).apiOnly().except(['index'])
router.patch('products/:product_id/variations/:Id/restore', [VariationsController, 'restore'])

const InventoriesController = () => import('#controllers/inventories_controller')
router.resource('warehouse.inventory', InventoriesController).apiOnly().only(['index', 'show'])

const BudgetingsController = () => import('#controllers/budgetings_controller')
router.resource('budgeting', BudgetingsController).apiOnly()

const InventoryOrdersController = () => import('#controllers/inventory_orders_controller')
router
  .resource('inventory-orders', InventoryOrdersController)
  .apiOnly()
  .only(['index', 'show', 'destroy'])

const InventoryOrderItemsController = () => import('#controllers/inventory_order_items_controller')
router
  .resource('inventory-orders.items', InventoryOrderItemsController)
  .apiOnly()
  .only(['store', 'update', 'destroy'])

const PurchaseOrdersController = () => import('#controllers/purchase_orders_controller')
router.resource('purchase-orders', PurchaseOrdersController).apiOnly().only(['store', 'update'])
router.post('purchase-orders/:id/confirm', [PurchaseOrdersController, 'confirm'])

const TransferOrdersController = () => import('#controllers/transfer_orders_controller')
router.resource('transfer-orders', TransferOrdersController).apiOnly().only(['store', 'update'])
router.post('transfer-orders/:id/confirm', [TransferOrdersController, 'confirm'])

const AdjustmentsController = () => import('#controllers/adjustments_controller')
router.resource('adjustments', AdjustmentsController).apiOnly()
router.patch('adjustments/:id/approve', [AdjustmentsController, 'approve'])
router.patch('adjustments/:id/reject', [AdjustmentsController, 'reject'])

const PhysicalCountReportsController = () =>
  import('#controllers/physical_count_reports_controller')
router
  .resource('warehouses.physical-count-reports', PhysicalCountReportsController)
  .apiOnly()
  .only(['index', 'store', 'show'])
