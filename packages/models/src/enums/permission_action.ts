export enum PermissionAction {
    // Catalog & Products
    PRODUCT_CREATE = 'products:create',
    PRODUCT_READ = 'products:read',
    PRODUCT_UPDATE = 'products:update',
    PRODUCT_DELETE = 'products:delete',
    CATEGORY_READ = 'categories:read',
    CATEGORY_MANAGE = 'categories:manage',
    ATTRIBUTE_READ = 'attributes:read',
    ATTRIBUTE_MANAGE = 'attributes:manage',
    RETURN_POLICY_READ = 'return_policies:read',
    RETURN_POLICY_MANAGE = 'return_policies:manage',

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
    PROCUREMENT_READ = 'procurement:read',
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
    CUSTOMER_NOTES_MANAGE = 'customers:notes_manage',
    CUSTOMER_DISCOUNT_MANAGE = 'customers:discount_manage',
    CUSTOMER_DISCOUNT_APPROVE = 'customers:discount_approve',
    EMPLOYEE_READ = 'employees:read',
    EMPLOYEE_MANAGE = 'employees:manage',
    ROLE_READ = 'roles:read',
    ROLE_MANAGE = 'roles:manage',
    PERMISSION_READ = 'permissions:read',
    AUDIT_LOG_READ = 'audit_logs:read',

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
    WALLET_READ = 'wallets:read',
    WALLET_MANAGE = 'wallets:manage',

    // Module Access
    DASHBOARD_READ = 'dashboard:read',
    RECEIVING_READ = 'receiving:read',
    RECEIVING_MANAGE = 'receiving:manage',
    RECEIVING_CONFIRM = 'receiving:confirm',
    PAYMENT_APPROVAL_READ = 'payment_approvals:read',
    PAYMENT_APPROVAL_MANAGE = 'payment_approvals:manage',
    FACEBOOK_PAGES_MANAGE = 'facebook_pages:manage',

    // Discrepancies
    DISCREPANCIES_READ = 'discrepancies:read',
    DISCREPANCIES_CREATE = 'discrepancies:create',
    DISCREPANCIES_APPROVE = 'discrepancies:approve',

    // Brand Management
    BRAND_READ = 'brand:read',
    BRAND_MANAGE = 'brand:manage',

    SALES_AGENT_SALES_READ = 'sales_agents_sales:read',
    DELIVERY_ZONES_MANAGE = 'delivery_zones:manage',
    INVENTORY_REPORTS_CREATE = 'inventory_reports:create',
}
