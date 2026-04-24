export enum PermissionAction {
    // Catalog & Products
    PRODUCT_CREATE = 'products:create',
    PRODUCT_READ = 'products:read',
    PRODUCT_UPDATE = 'products:update',
    PRODUCT_DELETE = 'products:delete',
    CATEGORY_MANAGE = 'categories:manage',
    ATTRIBUTE_MANAGE = 'attributes:manage',

    // Inventory & Warehousing
    INVENTORY_READ = 'inventory:read',
    INVENTORY_UPDATE = 'inventory:update',
    WAREHOUSE_READ = 'warehouses:read',
    WAREHOUSE_MANAGE = 'warehouses:manage',
    SUPPLIER_READ = 'suppliers:read',
    SUPPLIER_MANAGE = 'suppliers:manage',

    // Orders & Sales
    ORDER_READ = 'orders:read',
    ORDER_UPDATE = 'orders:update',
    ADJUSTMENT_READ = 'adjustments:read',
    ADJUSTMENT_CREATE = 'adjustments:create',
    ADJUSTMENT_APPROVE = 'adjustments:approve',
    PROCUREMENT_CONFIRM = 'procurement:confirm',
    PROCUREMENT_MANAGE = 'procurement:manage',
    RELEASING_READ = 'releasing:read',
    RELEASING_MANAGE = 'releasing:manage',
    SALES_READ = 'sales:read',
    REFUND_READ = 'refunds:read',
    REFUND_MANAGE = 'refunds:manage',
    REFUND_APPROVE = 'refunds:approve',
    QUOTATION_READ = 'quotations:read',
    QUOTATION_CREATE = 'quotations:create',
    QUOTATION_MANAGE = 'quotations:manage',

    // Administration & HR
    CUSTOMER_READ = 'customers:read',
    CUSTOMER_MANAGE = 'customers:manage',
    EMPLOYEE_READ = 'employees:read',
    EMPLOYEE_MANAGE = 'employees:manage',
    ROLE_READ = 'roles:read',
    ROLE_MANAGE = 'roles:manage',
    PERMISSION_READ = 'permissions:read',

    // Marketing & Settings
    COUPON_READ = 'coupons:read',
    COUPON_MANAGE = 'coupons:manage',
    EVENT_READ = 'events:read',
    EVENT_MANAGE = 'events:manage',
    SETTINGS_READ = 'settings:read',
    SETTINGS_UPDATE = 'settings:update',

    // Finance & Support
    BUDGET_READ = 'budgeting:read',
    BUDGET_MANAGE = 'budgeting:manage',
    REPORT_READ = 'reports:read',
    CHAT_READ = 'chats:read',
    CHAT_SEND = 'chats:send',
    CHAT_MANAGE = 'chats:manage',

    // Module Access
    DASHBOARD_MANAGE = 'dashboard:manage',
    RECEIVING_MANAGE = 'receiving:manage',
    PAYMENT_APPROVAL_MANAGE = 'payment_approvals:manage',
    FACEBOOK_PAGES_MANAGE = 'facebook_pages:manage',
}
