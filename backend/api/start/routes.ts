/*
|--------------------------------------------------------------------------
| Routes file
|--------------------------------------------------------------------------
|
| The routes file is used for defining the HTTP routes.
|
*/

import router from '@adonisjs/core/services/router'
import { middleware } from '#start/kernel'
import { controllers } from '#generated/controllers'
import transmit from '@adonisjs/transmit/services/main'
import { authThrottle, paymentThrottle, rootThrottle, throttle } from '#start/limiter'

// Register SSE endpoints: /__transmit/events, /__transmit/subscribe, /__transmit/unsubscribe
transmit.registerRoutes()

router.get('/', async () => {
  return { status: 'up', service: 'pentacore-api' }
})

// Auth (public)
router.post('/register', [controllers.Auth, 'register']).use(authThrottle)
router.post('/auth/check-email', [controllers.Auth, 'checkEmail']).use(throttle)
router.post('/employee/login', [controllers.Auth, 'employeeLogin']).use(authThrottle)
router.post('/customer/login', [controllers.Auth, 'customerLogin']).use(authThrottle)
router.post('/root/login', [controllers.Auth, 'rootLogin']).use(rootThrottle)
router
  .post('/auth/two-factor/challenge', [controllers.Auth, 'twoFactorChallenge'])
  .use(rootThrottle)
router.post('/restore/:id', [controllers.Auth, 'restore']).use(throttle)
router.get('/auth/status', [controllers.Auth, 'status']).use(throttle)
router.get('/auth/verify-email', [controllers.Auth, 'verifyEmail']).use(throttle)
router
  .post('/auth/resend-verification', [controllers.Auth, 'resendVerificationEmail'])
  .use(authThrottle)
router
  .get('/csrf-token', async ({ response }) => {
    return response.noContent()
  })
  .use(throttle)

// Password reset (public — user has no session yet)
router
  .get('/auth/reset-password-email/:email', [controllers.Auth, 'sendResetPasswordEmail'])
  .use(authThrottle)
router.get('/auth/validate-reset-token', [controllers.Auth, 'validateResetToken']).use(throttle)
router.patch('/auth/reset-password', [controllers.Auth, 'resetPassword']).use(authThrottle)

// SEO & Search Engines (public)
router.get('/sitemap.xml', [controllers.Seo, 'sitemap'])
router.get('/robots.txt', [controllers.Seo, 'robots'])

// Webhooks (public)

router
  .post('/webhooks/xendit', [controllers.XenditWebhooks, 'receive'])
  .use(middleware.xenditWebhook())
router.post('/webhooks/xendit/payment-methods', [
  controllers.XenditWebhooks,
  'receivePaymentMethod',
])
router.get('/webhooks/facebook', [controllers.FacebookWebhooks, 'verify'])
router
  .post('/webhooks/facebook', [controllers.FacebookWebhooks, 'receive'])
  .use(middleware.facebookWebhook())

// Social auth
router.get('/:provider/redirect', [controllers.Auth, 'redirect'])
router.get('/:provider/callback', [controllers.Auth, 'callback'])

// Categories (public)
router.get('categories', [controllers.Categories, 'index']).use(throttle)
router
  .get('categories/:id', [controllers.Categories, 'show'])
  .where('id', /^[0-9]+$/)
  .use(throttle)
router
  .get('categories/:id/variations', [controllers.Categories, 'variations'])
  .where('id', /^[0-9]+$/)
  .use(throttle)
router
  .get('categories/:slug', [controllers.Categories, 'showBySlug'])
  .where('slug', /^[a-z0-9-]+$/)
  .use(throttle)
router
  .get('categories/:category_id/sub-categories', [controllers.SubCategories, 'index'])
  .use(throttle)

// Products (public)
router.get('products', [controllers.Products, 'index']).use(throttle)
router
  .get('products/:id', [controllers.Products, 'show'])
  .where('id', /^[0-9]+$/)
  .use(throttle)
router
  .get('products/:slug', [controllers.Products, 'showBySlug'])
  .where('slug', /^[a-z0-9-]+$/)
  .use(throttle)
router.get('products/:product_id/variations', [controllers.Variations, 'index']).use(throttle)
router.get('products/:product_id/variations/:id', [controllers.Variations, 'show']).use(throttle)

// Variations Stock (public)
router.get('variations/stock', [controllers.Variations, 'getStocks']).use(throttle)
router
  .post('variations/pickup-availability', [controllers.Variations, 'pickupAvailability'])
  .use(throttle)

// Brand Settings (public)
router.get('brand', [controllers.BrandSettings, 'index'])

// Shipping (public)
router.post('shipping/calculate', [controllers.ShippingZones, 'calculateFee']).use(throttle)

// Auth (requires session)
router
  .group(() => {
    router.post('/logout', [controllers.Auth, 'logout'])
    router.patch('/change-password', [controllers.Auth, 'changePassword'])
    router.post('/auth/send-verification', [controllers.Auth, 'sendVerificationEmail'])
    router.get('/me', [controllers.Auth, 'me'])
    router.get('portal/badge-counts', [controllers.PortalBadges, 'index'])
    router.get('/auth/two-factor/setup', [controllers.Auth, 'twoFactorSetup'])
    router.post('/auth/two-factor/confirm', [controllers.Auth, 'twoFactorConfirm'])
    router.delete('/auth/two-factor', [controllers.Auth, 'twoFactorDisable'])
    router.delete('/auth/users/:id/two-factor', [controllers.Auth, 'adminRemoveTwoFactor'])

    // Address
    router
      .group(() => {
        router.get('countries', [controllers.Addresses, 'getCountries'])
        router.get('provinces', [controllers.Addresses, 'getProvinces'])
        router.get('cities-municipalities', [controllers.Addresses, 'getCitiesMunicipalities'])
      })
      .prefix('address')

    // Queue Stream
    router.get('releasing/queue/stream/:id', [controllers.CustomerOrderReleases, 'stream'])
    router.get('releasing/queue/:id', [controllers.CustomerOrderReleases, 'getQueue'])

    // Customers
    router.resource('customers', controllers.Customers).apiOnly().except(['store'])
    router.get('customers/:id/addresses', [controllers.Customers, 'showAddresses'])
    router.post('customers/:id/addresses', [controllers.Customers, 'storeAddress'])
    router.patch('customers/:id/addresses/:address_id', [controllers.Customers, 'updateAddress'])
    router.delete('customers/:id/addresses/:address_id', [controllers.Customers, 'destroyAddress'])
    router.patch('customers/:id/set-shipping-address/:address_id', [
      controllers.Customers,
      'setShippingAddress',
    ])
    router.patch('customers/:id/set-billing-address/:address_id', [
      controllers.Customers,
      'setBillingAddress',
    ])

    // Customer Discounts
    router
      .resource('customer-discounts', controllers.CustomerDiscounts)
      .apiOnly()
      .only(['update', 'destroy'])

    // Customer Product Discounts
    router.get('customers/:customer_id/product-discounts', [
      controllers.CustomerProductDiscounts,
      'index',
    ])
    router.post('customers/:customer_id/product-discounts', [
      controllers.CustomerProductDiscounts,
      'store',
    ])
    router.patch('customers/:customer_id/product-discounts/:variation_id', [
      controllers.CustomerProductDiscounts,
      'update',
    ])
    router.patch('customers/:customer_id/product-discounts/:variation_id/approve', [
      controllers.CustomerProductDiscounts,
      'approve',
    ])
    router.patch('customers/:customer_id/product-discounts/:variation_id/reject', [
      controllers.CustomerProductDiscounts,
      'reject',
    ])
    router.delete('customers/:customer_id/product-discounts/:variation_id', [
      controllers.CustomerProductDiscounts,
      'destroy',
    ])

    // Customer Notes
    router
      .resource('customer-notes', controllers.CustomerNotes)
      .apiOnly()
      .only(['update', 'destroy'])

    // Guest Customers
    router.resource('guest-customers', controllers.GuestCustomers).apiOnly()

    // Customer Socials
    router.post('customer-socials', [controllers.CustomerSocials, 'store'])
    router.post('customers/:customer_id/socials', [controllers.CustomerSocials, 'storeForCustomer'])
    router.patch('customer-socials/:id', [controllers.CustomerSocials, 'update'])
    router.delete('customer-socials/:id', [controllers.CustomerSocials, 'destroy'])

    // Warehouse Prices
    router
      .resource('warehouse.prices', controllers.WarehousePrices)
      .apiOnly()
      .only(['update', 'show'])

    // Quotations
    router.resource('quotations', controllers.Quotations).apiOnly().except(['index', 'show'])
    router.patch('quotations/:id/confirm', [controllers.Quotations, 'confirm'])
    router.get('quotations/:id/pdf', [controllers.Quotations, 'downloadPdf'])
    router.get('quotations/:id/invoice/pdf', [controllers.Quotations, 'downloadDeliveryReceiptPdf'])

    // Quotation Items
    router.resource('quotations.items', controllers.QuotationItems).apiOnly().except(['index'])

    // Employees
    router.get('employees/names', [controllers.Employees, 'indexNames'])
    router.resource('employees', controllers.Employees).apiOnly()
    router.patch('employees/:id/update-role/:role_id', [controllers.Employees, 'updateRole'])
    router.get('employees/:id/temporary-role-assignments', [
      controllers.Employees,
      'temporaryRoles',
    ])
    router.post('employees/:id/temporary-role-assignments', [
      controllers.Employees,
      'assignTemporaryRole',
    ])
    router.patch('employees/:id/temporary-role-assignments/:assignment_id', [
      controllers.Employees,
      'updateTemporaryRole',
    ])
    router.post('employees/:id/temporary-role-assignments/:assignment_id/revoke', [
      controllers.Employees,
      'revokeTemporaryRole',
    ])
    router.patch('employees/:id/reset-password', [controllers.Employees, 'resetPassword'])
    router.patch('employees/:id/set-active', [controllers.Employees, 'setActive'])
    router.patch('employees/:id/set-inactive', [controllers.Employees, 'setInactive'])

    // Warehouses
    router.get('warehouses/for-fulfillment', [controllers.Warehouses, 'forFulfillment'])
    router.get('warehouses/mine', [controllers.Warehouses, 'myWarehouses'])
    router.get('/releasing/warehouse/:warehouse_id/checkers', [
      controllers.CustomerOrderReleases,
      'getEligibleCheckers',
    ])
    router.resource('warehouses', controllers.Warehouses).apiOnly()
    router.patch('warehouses/:id/assign', [controllers.Warehouses, 'assignStaff'])
    router.patch('warehouses/:id/restore', [controllers.Warehouses, 'restore'])
    router.patch('warehouses/:id/toggle-status', [controllers.Warehouses, 'toggleStatus'])
    router.patch('warehouses/:id/default', [controllers.Warehouses, 'setDefault'])

    // Shipping Zones
    router.get('shipping-zones/assigned-cities', [controllers.ShippingZones, 'getAssignedCities'])
    router.resource('shipping-zones', controllers.ShippingZones).apiOnly()
    router.post('shipping-zones/:id/cities', [controllers.ShippingZones, 'assignCities'])
    router.put('shipping-zones/:id/cities', [controllers.ShippingZones, 'setCities'])
    router.delete('shipping-zones/:id/cities/:city_code', [controllers.ShippingZones, 'removeCity'])
    router.put('shipping-zones/:id/rates', [controllers.ShippingZones, 'updateRates'])

    // Categories
    router.resource('categories', controllers.Categories).apiOnly().only(['store', 'destroy'])
    router.patch('categories/:id/update-name', [controllers.Categories, 'updateName'])
    router.patch('categories/:id/restore', [controllers.Categories, 'restore'])
    router.patch('categories/:id/update-unit', [controllers.Categories, 'updateUnit'])
    router.patch('categories/:id/update-item-class', [controllers.Categories, 'updateItemClass'])

    // Sub-categories
    router
      .resource('categories.sub-categories', controllers.SubCategories)
      .apiOnly()
      .only(['store', 'update', 'destroy'])

    // Attributes
    router
      .resource('categories.attributes', controllers.Attributes)
      .apiOnly()
      .except(['index', 'show'])

    // Attribute values
    router
      .resource('categories.attributes.values', controllers.AttributeValues)
      .apiOnly()
      .except(['show'])

    // Return policies
    router.resource('return-policies', controllers.ReturnPolicies).apiOnly()

    // Products
    router.resource('products', controllers.Products).apiOnly().only(['store', 'update', 'destroy'])
    router.patch('products/:id/restore', [controllers.Products, 'restore'])
    router.patch('products/:id/associate-variation/:variation_id', [
      controllers.Products,
      'updateAssociatedVariation',
    ])
    router.patch('products/:id/return-policy', [controllers.Products, 'updateReturnPolicy'])
    router.patch('products/:id/default-variation/:variation_id', [
      controllers.Products,
      'updateDefaultVariation',
    ])
    router.patch('products/:id/update-description', [controllers.Products, 'updateDescription'])
    router.patch('products/:id/update-increment', [controllers.Products, 'updateIncrement'])

    // Product images
    router
      .resource('products.images', controllers.ProductImages)
      .apiOnly()
      .only(['store', 'destroy'])
    router.patch('products/:product_id/images/:id/default', [
      controllers.ProductImages,
      'setDefaultImage',
    ])

    // Variations
    router
      .resource('products.variations', controllers.Variations)
      .apiOnly()
      .only(['store', 'update', 'destroy'])
    router.patch('products/:product_id/variations/:id/restore', [controllers.Variations, 'restore'])
    router.patch('products/:product_id/variations/:id/set-image/:image_id', [
      controllers.Variations,
      'setImage',
    ])
    router.patch('products/:product_id/variations/:id/remove-image', [
      controllers.Variations,
      'removeImage',
    ])
    router.patch('products/:product_id/variations/:id/set-price', [
      controllers.Variations,
      'setPrice',
    ])
    router.patch('products/:product_id/variations/:id/set-availability', [
      controllers.Variations,
      'toggleAvailability',
    ])

    // Inventory Reports
    router.get('inventory/reports/summary', [controllers.InventoryReports, 'summary'])
    router.get('inventory/reports/ledger', [controllers.InventoryReports, 'ledger'])
    router.get('inventory/reports/pdf', [controllers.InventoryReports, 'pdf'])
    router.get('inventory/reports/export', [controllers.InventoryReports, 'export'])

    // Inventory Movement Reports
    router.get('inventory/reports/movements/summary', [
      controllers.InventoryMovementReports,
      'summary',
    ])
    router.get('inventory/reports/movements/ledger', [
      controllers.InventoryMovementReports,
      'ledger',
    ])
    router.get('inventory/reports/movements/pdf', [controllers.InventoryMovementReports, 'pdf'])
    router.get('inventory/reports/movements/export', [
      controllers.InventoryMovementReports,
      'export',
    ])

    // Inventory
    router
      .get('inventory/snapshot-dates', [controllers.Inventories, 'snapshotDates'])
      .as('inventory.snapshot_dates')
    router
      .get('warehouse/:warehouse_id/inventory/snapshot-dates', [
        controllers.Inventories,
        'snapshotDates',
      ])
      .as('warehouse.inventory.snapshot_dates')
    router
      .get('inventory/category-summary', [controllers.Inventories, 'categorySummary'])
      .as('inventory.category_summary')
    router
      .get('warehouse/:warehouse_id/inventory/category-summary', [
        controllers.Inventories,
        'categorySummary',
      ])
      .as('warehouse.inventory.category_summary')
    router.get('inventory', [controllers.Inventories, 'index'])
    router.get('inventory/stock-movement', [controllers.Inventories, 'getStockMovements'])
    router.get('inventory/supplier-stocks', [controllers.SupplierStocks, 'index'])
    router.get('inventory/items/:variationId/suppliers', [controllers.SupplierStocks, 'show'])
    router.put('inventory/items/:variationId/suppliers', [controllers.SupplierStocks, 'update'])
    router.get('inventory/:id', [controllers.Inventories, 'showGlobal'])
    router
      .resource('warehouse.inventory', controllers.Inventories)
      .apiOnly()
      .only(['index', 'show'])
    router.patch('warehouse/:warehouse_id/inventory/:id/update-threshold', [
      controllers.Inventories,
      'updateThreshold',
    ])
    router.patch('warehouse/:warehouse_id/inventory/:id/toggle-availability', [
      controllers.Inventories,
      'toggleAvailability',
    ])

    // Inventory orders
    router
      .resource('inventory-orders', controllers.InventoryOrders)
      .apiOnly()
      .only(['index', 'show', 'destroy'])
    router.post('inventory-orders/upload', [controllers.InventoryOrders, 'uploadAttachment'])

    // Inventory order items
    router
      .resource('inventory-orders.items', controllers.InventoryOrderItems)
      .apiOnly()
      .only(['store', 'update', 'destroy'])

    // Purchase orders
    router
      .resource('purchase-orders', controllers.PurchaseOrders)
      .apiOnly()
      .only(['store', 'update'])
    router.post('purchase-orders/:id/confirm', [controllers.PurchaseOrders, 'confirm'])
    router.patch('purchase-orders/:id/items', [
      controllers.PurchaseOrders,
      'updatePurchaseOrderItems',
    ])
    router.patch('purchase-orders/:id/paid', [controllers.PurchaseOrders, 'markAsPaid'])

    // Supplier credit
    router.patch('suppliers/:id/credit', [controllers.Suppliers, 'adjustCredit'])

    // Undelivered purchase order items
    router.get('undelivered-purchase-order-items', [
      controllers.UndeliveredPurchaseOrderItems,
      'index',
    ])
    router.patch('undelivered-purchase-order-items/add', [
      controllers.UndeliveredPurchaseOrderItems,
      'add',
    ])
    router.patch('undelivered-purchase-order-items/decrease', [
      controllers.UndeliveredPurchaseOrderItems,
      'decrease',
    ])

    // Purchase requisitions
    router.resource('purchase-requisitions', controllers.PurchaseRequisitions).apiOnly()
    router.get('purchase-requisitions/:id/download', [controllers.PurchaseRequisitions, 'download'])

    // Transfer orders
    router
      .resource('transfer-orders', controllers.TransferOrders)
      .apiOnly()
      .only(['store', 'update'])
    router.post('transfer-orders/:id/confirm', [controllers.TransferOrders, 'confirm'])
    router.post('return-orders/:id/confirm', [controllers.InventoryOrders, 'confirm'])
    router.post('receiving/:id/finalize', [controllers.InventoryOrders, 'finalize'])
    router.patch('transfer-orders/:id/items', [controllers.TransferOrders, 'updateItems'])

    // Adjustments
    router.resource('adjustments', controllers.Adjustments).apiOnly()
    router.patch('adjustments/:id/approve', [controllers.Adjustments, 'approve'])
    router.patch('adjustments/:id/reject', [controllers.Adjustments, 'reject'])
    router.post('adjustments/upload', [controllers.Adjustments, 'uploadAttachment'])

    // Customer Orders
    router
      .resource('customer-orders', controllers.CustomerOrders)
      .apiOnly()
      .only(['index', 'show', 'update'])
    router.post('customer-orders', [controllers.CustomerOrders, 'store']).use(paymentThrottle)
    router.patch('customer-orders/:id/cancel-request', [
      controllers.CustomerOrders,
      'cancelRequest',
    ])
    router.patch('customer-orders/:id/approve-cancel-request', [
      controllers.CustomerOrders,
      'approveCancelRequest',
    ])
    router.patch('customer-orders/:id/confirm-cancel-request', [
      controllers.CustomerOrders,
      'confirmCancelRequest',
    ])
    router.post('customer-orders/:id/submit-payment-proof', [
      controllers.CustomerOrders,
      'submitPaymentProof',
    ])

    // Customer Coupons
    router.get('customer/coupons/active', [controllers.CustomerCoupons, 'getActive'])
    router.get('customer/coupons/available', [controllers.CustomerCoupons, 'getAvailable'])
    router.post('customer/coupons/claim-by-code', [controllers.CustomerCoupons, 'claimByCode'])
    router.post('customer/coupons/:id/claim', [controllers.CustomerCoupons, 'claim'])

    // Customer Cart Items
    router.resource('cart', controllers.CustomerCartItems).apiOnly().except(['update', 'show'])
    router.patch('cart/increment/:id', [controllers.CustomerCartItems, 'increment'])
    router.patch('cart/decrement/:id', [controllers.CustomerCartItems, 'decrement'])
    router.patch('cart/check/:id', [controllers.CustomerCartItems, 'check'])

    // Customer Order Releases
    router
      .resource('releasing', controllers.CustomerOrderReleases)
      .apiOnly()
      .only(['index', 'store'])
    router.get('releasing/order/:id', [controllers.CustomerOrderReleases, 'getOrderReleases'])
    router.post('releasing/upload', [controllers.CustomerOrderReleases, 'uploadDeliveryProof'])
    router.post('releasing/order/:id/confirm-delivery', [
      controllers.CustomerOrderReleases,
      'confirmDelivery',
    ])
    router.patch('releasing/delivery/:id/whereabouts', [
      controllers.CustomerOrderReleases,
      'updateWhereabouts',
    ])
    router.post('releasing/delivery/:id/cancel-transit', [
      controllers.CustomerOrderReleases,
      'cancelTransit',
    ])
    router.post('releasing/delivery/:id/redispatch', [
      controllers.CustomerOrderReleases,
      'redispatchDelivery',
    ])
    router.post('releasing/delivery/:id/return-to-warehouse', [
      controllers.CustomerOrderReleases,
      'returnToWarehouse',
    ])
    router.get('releasing/:id/pdf', [controllers.CustomerOrderReleases, 'getReleaseForm'])
    router.get('releasing/:id/delivery-receipt-pdf', [
      controllers.CustomerOrderReleases,
      'getDeliveryReceipt',
    ])

    // Warehouse Release Queue
    router.post('releasing/queue/:id/add/:warehouse_id', [
      controllers.CustomerOrderReleases,
      'addToQueue',
    ])
    router.patch('releasing/queue/:id/begin', [
      controllers.CustomerOrderReleases,
      'beginProcessing',
    ])
    router.patch('releasing/queue/:id/cancel-processing', [
      controllers.CustomerOrderReleases,
      'cancelProcessing',
    ])
    router.patch('releasing/queue/:id/cancel', [controllers.CustomerOrderReleases, 'cancelQueue'])

    // Refund Requests
    router
      .resource('refund-requests', controllers.RefundRequests)
      .apiOnly()
      .only(['index', 'show', 'store', 'update', 'destroy'])
    router.post('refund-requests/upload', [controllers.RefundRequests, 'uploadImage'])

    router.patch('refund-requests/:id/approve', [controllers.RefundRequests, 'approve'])
    router.patch('refund-requests/:id/confirm-return', [
      controllers.RefundRequests,
      'confirmReturn',
    ])
    router.patch('refund-requests/:id/reject', [controllers.RefundRequests, 'reject'])
    router.patch('refund-requests/:id/confirm-payout', [
      controllers.RefundRequests,
      'confirmPayout',
    ])
    router.patch('refund-requests/:id/under-review', [controllers.RefundRequests, 'underReview'])

    // Refund Request Items
    router
      .resource('refund-requests.items', controllers.RefundRequestItems)
      .apiOnly()
      .except(['index', 'show'])

    // Discrepancy Reports
    router
      .resource('discrepancy-reports', controllers.DiscrepancyReports)
      .apiOnly()
      .only(['index', 'show', 'store', 'update', 'destroy'])
    router.post('discrepancy-reports/upload', [controllers.DiscrepancyReports, 'uploadAttachment'])
    router.patch('discrepancy-reports/:id/approve', [controllers.DiscrepancyReports, 'approve'])
    router.patch('discrepancy-reports/:id/reject', [controllers.DiscrepancyReports, 'reject'])

    // Audit Logs
    router.resource('audit-logs', controllers.AuditLogs).apiOnly().except(['store', 'update'])

    // Notifications
    router.get('notifications', [controllers.Notifications, 'index'])
    router.get('notifications/unread-count', [controllers.Notifications, 'unreadCount'])
    router.patch('notifications/:id/read', [controllers.Notifications, 'markAsRead'])
    router.patch('notifications/read-all', [controllers.Notifications, 'markAllAsRead'])
    router.delete('notifications/:id', [controllers.Notifications, 'destroy'])

    // Wallets
    router.get('wallet', [controllers.Wallets, 'index'])
    router.post('wallet/topup', [controllers.Wallets, 'topUp'])
    router.post('wallet/withdraw', [controllers.Wallets, 'withdraw'])

    // Customer Payment Methods
    router.get('customer-payment-methods', [controllers.CustomerPaymentMethods, 'index'])
    router.get('customers/:id/payment-methods', [
      controllers.CustomerPaymentMethods,
      'showCustomerMethods',
    ])
    router.post('customer-payment-methods', [controllers.CustomerPaymentMethods, 'store'])
    router.post('customer-payment-methods/:id/auth', [controllers.CustomerPaymentMethods, 'auth'])
    router.delete('customer-payment-methods/:id', [controllers.CustomerPaymentMethods, 'destroy'])
    router.patch('customer-payment-methods/:id/default', [
      controllers.CustomerPaymentMethods,
      'setDefault',
    ])

    // Payment approvals
    router.resource('payment-approvals', controllers.PaymentApprovals).only(['index', 'show'])
    router.patch('payment-approvals/:id/decision', [controllers.PaymentApprovals, 'decide'])
    router.post('payment-approvals/:id/resubmit', [controllers.PaymentApprovals, 'resubmit'])

    // Supplier
    router.resource('suppliers', controllers.Suppliers).apiOnly()

    // System Administrators
    router.resource('system-administrators', controllers.SystemAdmins).apiOnly().except(['update'])
    router.patch('system-administrators/:id/reset-password', [
      controllers.SystemAdmins,
      'resetPassword',
    ])

    // Coupons
    router.get('coupons/:id/active-users', [controllers.Coupons, 'activeUsers'])
    router.get('coupons/:id/usage-history', [controllers.Coupons, 'usageHistory'])
    router.resource('coupons', controllers.Coupons).apiOnly().except(['update'])
    router.post('coupons/:id/give', [controllers.Coupons, 'give'])
    router.resource('value-coupons', controllers.ValueCoupons).apiOnly().only(['update', 'show'])
    router
      .resource('percentage-coupons', controllers.PercentageCoupons)
      .apiOnly()
      .only(['update', 'show'])

    // Events
    router.resource('events', controllers.Events).apiOnly()
    router.get('events/status/:status', [controllers.Events, 'getByStatus'])
    router.patch('events/:id/toggle-status', [controllers.Events, 'toggleStatus'])

    // Point Settings
    router.resource('point-settings', controllers.PointSettings).apiOnly()
    router.patch('point-settings/:id/toggle-status', [controllers.PointSettings, 'toggleStatus'])

    // Brand Settings (admin)
    router.put('brand', [controllers.BrandSettings, 'update'])
    router.post('brand/upload', [controllers.BrandSettings, 'uploadAsset'])
    router.post('brand/favicon', [controllers.BrandSettings, 'uploadFavicon'])

    // Roles & Permissions
    router.get('permissions', [controllers.Permissions, 'index'])
    router.get('roles/names', [controllers.Roles, 'indexNames'])
    router.resource('roles', controllers.Roles).apiOnly()

    // Budgeting
    router.get('budgeting/summary', [controllers.Budgetings, 'summary'])
    router.resource('budgeting', controllers.Budgetings).apiOnly()

    // Conversations
    router.get('conversations/my-active', [controllers.Conversations, 'myActive'])
    router
      .resource('conversations', controllers.Conversations)
      .apiOnly()
      .only(['index', 'show', 'store'])
    router.patch('conversations/:id/close', [controllers.Conversations, 'close'])
    router.patch('conversations/:id/block', [controllers.Conversations, 'block'])
    router.patch('conversations/:id/unblock', [controllers.Conversations, 'unblock'])
    router.post('conversations/:id/pin', [controllers.Conversations, 'pin'])
    router.delete('conversations/:id/pin', [controllers.Conversations, 'unpin'])
    router.get('conversations/:id/stream', [controllers.Conversations, 'stream'])

    // Messages
    router.get('/conversations/:conversation_id/messages', [controllers.Messages, 'index'])
    router.post('/conversations/:conversation_id/messages', [controllers.Messages, 'store'])
    router.get('/conversations/:conversation_id/get-sender/:message_id', [
      controllers.Messages,
      'getSenderName',
    ])
    router.post('/conversations/:conversation_id/typing', [controllers.Messages, 'typing'])
    router.patch('/conversations/:conversation_id/messages/read', [
      controllers.Messages,
      'markAsRead',
    ])

    // Attachments
    router.post('/messages/:message_id/attachments', [controllers.Attachments, 'store'])

    // Facebook Pages Management
    router.resource('facebook-pages', controllers.FacebookPages).apiOnly()

    // Forecast (Demand Forecasting)
    router.get('/forecast/performance', [controllers.Sales, 'performance'])
    router.get('/forecast/operational-kpis', [controllers.Sales, 'operationalKpis'])
    router.get('/forecast/chart-data', [controllers.Sales, 'chartData'])
    router.get('/forecast/predictions', [controllers.Sales, 'getPredictions'])
    router.get('/forecast/predictions/status', [controllers.Sales, 'getPredictionsStatus'])
    router.get('/forecast/historical-demand', [controllers.Sales, 'getHistoricalDemand'])
    router.put('/forecast/stock-levels', [controllers.Sales, 'updateStockLevels'])
    router.get('/forecast/model-analytics', [controllers.Sales, 'getModelAnalytics'])
    router.get('/forecast/dataset/download', [controllers.Sales, 'downloadDataset'])
    router.get('/forecast/reports/quarterly-sales', [controllers.Sales, 'downloadQuarterlyReport'])

    // Health Checks
    router.get('/health/live', [controllers.HealthChecks, 'live'])
    router.get('/health/ready', [controllers.HealthChecks, 'ready'])
  })
  .use([middleware.auth(), middleware.twoFactor()])
  .use(throttle)
