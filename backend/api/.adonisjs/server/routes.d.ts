import '@adonisjs/core/types/http'

type ParamValue = string | number | bigint | boolean

export type ScannedRoutes = {
  ALL: {
    'drive.fs.serve': { paramsTuple: [...ParamValue[]]; params: {'*': ParamValue[]} }
    'event_stream': { paramsTuple?: []; params?: {} }
    'subscribe': { paramsTuple?: []; params?: {} }
    'unsubscribe': { paramsTuple?: []; params?: {} }
    'auth.register': { paramsTuple?: []; params?: {} }
    'auth.check_email': { paramsTuple?: []; params?: {} }
    'auth.employee_login': { paramsTuple?: []; params?: {} }
    'auth.customer_login': { paramsTuple?: []; params?: {} }
    'auth.root_login': { paramsTuple?: []; params?: {} }
    'auth.two_factor_challenge': { paramsTuple?: []; params?: {} }
    'auth.restore': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'auth.status': { paramsTuple?: []; params?: {} }
    'auth.verify_email': { paramsTuple?: []; params?: {} }
    'auth.resend_verification_email': { paramsTuple?: []; params?: {} }
    'auth.send_reset_password_email': { paramsTuple: [ParamValue]; params: {'email': ParamValue} }
    'auth.validate_reset_token': { paramsTuple?: []; params?: {} }
    'auth.reset_password': { paramsTuple?: []; params?: {} }
    'seo.sitemap': { paramsTuple?: []; params?: {} }
    'seo.robots': { paramsTuple?: []; params?: {} }
    'xendit_webhooks.receive': { paramsTuple?: []; params?: {} }
    'xendit_webhooks.receive_payment_method': { paramsTuple?: []; params?: {} }
    'facebook_webhooks.verify': { paramsTuple?: []; params?: {} }
    'facebook_webhooks.receive': { paramsTuple?: []; params?: {} }
    'auth.redirect': { paramsTuple: [ParamValue]; params: {'provider': ParamValue} }
    'auth.callback': { paramsTuple: [ParamValue]; params: {'provider': ParamValue} }
    'categories.index': { paramsTuple?: []; params?: {} }
    'categories.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'categories.variations': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'categories.show_by_slug': { paramsTuple: [ParamValue]; params: {'slug': ParamValue} }
    'sub_categories.index': { paramsTuple: [ParamValue]; params: {'category_id': ParamValue} }
    'products.index': { paramsTuple?: []; params?: {} }
    'products.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.show_by_slug': { paramsTuple: [ParamValue]; params: {'slug': ParamValue} }
    'variations.index': { paramsTuple: [ParamValue]; params: {'product_id': ParamValue} }
    'variations.show': { paramsTuple: [ParamValue,ParamValue]; params: {'product_id': ParamValue,'id': ParamValue} }
    'variations.get_stocks': { paramsTuple?: []; params?: {} }
    'variations.pickup_availability': { paramsTuple?: []; params?: {} }
    'brand_settings.index': { paramsTuple?: []; params?: {} }
    'shipping_zones.calculate_fee': { paramsTuple?: []; params?: {} }
    'auth.logout': { paramsTuple?: []; params?: {} }
    'auth.change_password': { paramsTuple?: []; params?: {} }
    'auth.send_verification_email': { paramsTuple?: []; params?: {} }
    'auth.me': { paramsTuple?: []; params?: {} }
    'portal_badges.index': { paramsTuple?: []; params?: {} }
    'auth.two_factor_setup': { paramsTuple?: []; params?: {} }
    'auth.two_factor_confirm': { paramsTuple?: []; params?: {} }
    'auth.two_factor_disable': { paramsTuple?: []; params?: {} }
    'auth.admin_remove_two_factor': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'addresses.get_countries': { paramsTuple?: []; params?: {} }
    'addresses.get_provinces': { paramsTuple?: []; params?: {} }
    'addresses.get_cities_municipalities': { paramsTuple?: []; params?: {} }
    'customer_order_releases.stream': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_order_releases.get_queue': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.index': { paramsTuple?: []; params?: {} }
    'customers.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.show_addresses': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.store_address': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.update_address': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'address_id': ParamValue} }
    'customers.destroy_address': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'address_id': ParamValue} }
    'customers.set_shipping_address': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'address_id': ParamValue} }
    'customers.set_billing_address': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'address_id': ParamValue} }
    'customer_discounts.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_discounts.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_product_discounts.index': { paramsTuple: [ParamValue]; params: {'customer_id': ParamValue} }
    'customer_product_discounts.store': { paramsTuple: [ParamValue]; params: {'customer_id': ParamValue} }
    'customer_product_discounts.update': { paramsTuple: [ParamValue,ParamValue]; params: {'customer_id': ParamValue,'variation_id': ParamValue} }
    'customer_product_discounts.approve': { paramsTuple: [ParamValue,ParamValue]; params: {'customer_id': ParamValue,'variation_id': ParamValue} }
    'customer_product_discounts.reject': { paramsTuple: [ParamValue,ParamValue]; params: {'customer_id': ParamValue,'variation_id': ParamValue} }
    'customer_product_discounts.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'customer_id': ParamValue,'variation_id': ParamValue} }
    'customer_notes.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_notes.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'guest_customers.index': { paramsTuple?: []; params?: {} }
    'guest_customers.store': { paramsTuple?: []; params?: {} }
    'guest_customers.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'guest_customers.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'guest_customers.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_socials.store': { paramsTuple?: []; params?: {} }
    'customer_socials.store_for_customer': { paramsTuple: [ParamValue]; params: {'customer_id': ParamValue} }
    'customer_socials.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_socials.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'warehouse.prices.show': { paramsTuple: [ParamValue,ParamValue]; params: {'warehouse_id': ParamValue,'id': ParamValue} }
    'warehouse.prices.update': { paramsTuple: [ParamValue,ParamValue]; params: {'warehouse_id': ParamValue,'id': ParamValue} }
    'quotations.store': { paramsTuple?: []; params?: {} }
    'quotations.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'quotations.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'quotations.confirm': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'quotations.download_pdf': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'quotations.download_delivery_receipt_pdf': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'quotations.items.store': { paramsTuple: [ParamValue]; params: {'quotation_id': ParamValue} }
    'quotations.items.show': { paramsTuple: [ParamValue,ParamValue]; params: {'quotation_id': ParamValue,'id': ParamValue} }
    'quotations.items.update': { paramsTuple: [ParamValue,ParamValue]; params: {'quotation_id': ParamValue,'id': ParamValue} }
    'quotations.items.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'quotation_id': ParamValue,'id': ParamValue} }
    'employees.index_names': { paramsTuple?: []; params?: {} }
    'employees.index': { paramsTuple?: []; params?: {} }
    'employees.store': { paramsTuple?: []; params?: {} }
    'employees.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'employees.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'employees.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'employees.update_role': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'role_id': ParamValue} }
    'employees.temporary_roles': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'employees.assign_temporary_role': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'employees.update_temporary_role': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'assignment_id': ParamValue} }
    'employees.revoke_temporary_role': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'assignment_id': ParamValue} }
    'employees.reset_password': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'employees.set_active': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'employees.set_inactive': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'warehouses.for_fulfillment': { paramsTuple?: []; params?: {} }
    'warehouses.my_warehouses': { paramsTuple?: []; params?: {} }
    'customer_order_releases.get_eligible_checkers': { paramsTuple: [ParamValue]; params: {'warehouse_id': ParamValue} }
    'warehouses.index': { paramsTuple?: []; params?: {} }
    'warehouses.store': { paramsTuple?: []; params?: {} }
    'warehouses.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'warehouses.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'warehouses.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'warehouses.assign_staff': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'warehouses.restore': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'warehouses.toggle_status': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'warehouses.set_default': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shipping_zones.get_assigned_cities': { paramsTuple?: []; params?: {} }
    'shipping_zones.index': { paramsTuple?: []; params?: {} }
    'shipping_zones.store': { paramsTuple?: []; params?: {} }
    'shipping_zones.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shipping_zones.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shipping_zones.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shipping_zones.assign_cities': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shipping_zones.set_cities': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shipping_zones.remove_city': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'city_code': ParamValue} }
    'shipping_zones.update_rates': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'categories.store': { paramsTuple?: []; params?: {} }
    'categories.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'categories.update_name': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'categories.restore': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'categories.update_unit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'categories.update_item_class': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'categories.sub_categories.store': { paramsTuple: [ParamValue]; params: {'category_id': ParamValue} }
    'categories.sub_categories.update': { paramsTuple: [ParamValue,ParamValue]; params: {'category_id': ParamValue,'id': ParamValue} }
    'categories.sub_categories.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'category_id': ParamValue,'id': ParamValue} }
    'categories.attributes.store': { paramsTuple: [ParamValue]; params: {'category_id': ParamValue} }
    'categories.attributes.update': { paramsTuple: [ParamValue,ParamValue]; params: {'category_id': ParamValue,'id': ParamValue} }
    'categories.attributes.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'category_id': ParamValue,'id': ParamValue} }
    'categories.attributes.values.index': { paramsTuple: [ParamValue,ParamValue]; params: {'category_id': ParamValue,'attribute_id': ParamValue} }
    'categories.attributes.values.store': { paramsTuple: [ParamValue,ParamValue]; params: {'category_id': ParamValue,'attribute_id': ParamValue} }
    'categories.attributes.values.update': { paramsTuple: [ParamValue,ParamValue,ParamValue]; params: {'category_id': ParamValue,'attribute_id': ParamValue,'id': ParamValue} }
    'categories.attributes.values.destroy': { paramsTuple: [ParamValue,ParamValue,ParamValue]; params: {'category_id': ParamValue,'attribute_id': ParamValue,'id': ParamValue} }
    'return_policies.index': { paramsTuple?: []; params?: {} }
    'return_policies.store': { paramsTuple?: []; params?: {} }
    'return_policies.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'return_policies.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'return_policies.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.store': { paramsTuple?: []; params?: {} }
    'products.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.restore': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.update_associated_variation': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'variation_id': ParamValue} }
    'products.update_return_policy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.update_default_variation': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'variation_id': ParamValue} }
    'products.update_description': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.update_increment': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.images.store': { paramsTuple: [ParamValue]; params: {'product_id': ParamValue} }
    'products.images.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'product_id': ParamValue,'id': ParamValue} }
    'product_images.set_default_image': { paramsTuple: [ParamValue,ParamValue]; params: {'product_id': ParamValue,'id': ParamValue} }
    'products.variations.store': { paramsTuple: [ParamValue]; params: {'product_id': ParamValue} }
    'products.variations.update': { paramsTuple: [ParamValue,ParamValue]; params: {'product_id': ParamValue,'id': ParamValue} }
    'products.variations.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'product_id': ParamValue,'id': ParamValue} }
    'variations.restore': { paramsTuple: [ParamValue,ParamValue]; params: {'product_id': ParamValue,'id': ParamValue} }
    'variations.set_image': { paramsTuple: [ParamValue,ParamValue,ParamValue]; params: {'product_id': ParamValue,'id': ParamValue,'image_id': ParamValue} }
    'variations.remove_image': { paramsTuple: [ParamValue,ParamValue]; params: {'product_id': ParamValue,'id': ParamValue} }
    'variations.set_price': { paramsTuple: [ParamValue,ParamValue]; params: {'product_id': ParamValue,'id': ParamValue} }
    'variations.toggle_availability': { paramsTuple: [ParamValue,ParamValue]; params: {'product_id': ParamValue,'id': ParamValue} }
    'inventory_reports.summary': { paramsTuple?: []; params?: {} }
    'inventory_reports.ledger': { paramsTuple?: []; params?: {} }
    'inventory_reports.pdf': { paramsTuple?: []; params?: {} }
    'inventory_reports.export': { paramsTuple?: []; params?: {} }
    'inventory_movement_reports.summary': { paramsTuple?: []; params?: {} }
    'inventory_movement_reports.ledger': { paramsTuple?: []; params?: {} }
    'inventory_movement_reports.pdf': { paramsTuple?: []; params?: {} }
    'inventory_movement_reports.export': { paramsTuple?: []; params?: {} }
    'inventory.snapshot_dates': { paramsTuple?: []; params?: {} }
    'warehouse.inventory.snapshot_dates': { paramsTuple: [ParamValue]; params: {'warehouse_id': ParamValue} }
    'inventory.category_summary': { paramsTuple?: []; params?: {} }
    'warehouse.inventory.category_summary': { paramsTuple: [ParamValue]; params: {'warehouse_id': ParamValue} }
    'inventories.index': { paramsTuple?: []; params?: {} }
    'inventories.get_stock_movements': { paramsTuple?: []; params?: {} }
    'supplier_stocks.index': { paramsTuple?: []; params?: {} }
    'supplier_stocks.show': { paramsTuple: [ParamValue]; params: {'variationId': ParamValue} }
    'supplier_stocks.update': { paramsTuple: [ParamValue]; params: {'variationId': ParamValue} }
    'inventories.show_global': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'warehouse.inventory.index': { paramsTuple: [ParamValue]; params: {'warehouse_id': ParamValue} }
    'warehouse.inventory.show': { paramsTuple: [ParamValue,ParamValue]; params: {'warehouse_id': ParamValue,'id': ParamValue} }
    'inventories.update_threshold': { paramsTuple: [ParamValue,ParamValue]; params: {'warehouse_id': ParamValue,'id': ParamValue} }
    'inventories.toggle_availability': { paramsTuple: [ParamValue,ParamValue]; params: {'warehouse_id': ParamValue,'id': ParamValue} }
    'inventory_orders.index': { paramsTuple?: []; params?: {} }
    'inventory_orders.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'inventory_orders.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'inventory_orders.upload_attachment': { paramsTuple?: []; params?: {} }
    'inventory_orders.items.store': { paramsTuple: [ParamValue]; params: {'inventory_order_id': ParamValue} }
    'inventory_orders.items.update': { paramsTuple: [ParamValue,ParamValue]; params: {'inventory_order_id': ParamValue,'id': ParamValue} }
    'inventory_orders.items.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'inventory_order_id': ParamValue,'id': ParamValue} }
    'purchase_orders.store': { paramsTuple?: []; params?: {} }
    'purchase_orders.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchase_orders.confirm': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchase_orders.update_purchase_order_items': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchase_orders.mark_as_paid': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'suppliers.adjust_credit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'undelivered_purchase_order_items.index': { paramsTuple?: []; params?: {} }
    'undelivered_purchase_order_items.add': { paramsTuple?: []; params?: {} }
    'undelivered_purchase_order_items.decrease': { paramsTuple?: []; params?: {} }
    'purchase_requisitions.index': { paramsTuple?: []; params?: {} }
    'purchase_requisitions.store': { paramsTuple?: []; params?: {} }
    'purchase_requisitions.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchase_requisitions.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchase_requisitions.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchase_requisitions.download': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'transfer_orders.store': { paramsTuple?: []; params?: {} }
    'transfer_orders.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'transfer_orders.confirm': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'inventory_orders.confirm': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'inventory_orders.finalize': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'transfer_orders.update_items': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'adjustments.index': { paramsTuple?: []; params?: {} }
    'adjustments.store': { paramsTuple?: []; params?: {} }
    'adjustments.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'adjustments.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'adjustments.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'adjustments.approve': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'adjustments.reject': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'adjustments.upload_attachment': { paramsTuple?: []; params?: {} }
    'customer_orders.index': { paramsTuple?: []; params?: {} }
    'customer_orders.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_orders.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_orders.store': { paramsTuple?: []; params?: {} }
    'customer_orders.cancel_request': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_orders.approve_cancel_request': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_orders.confirm_cancel_request': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_orders.submit_payment_proof': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_coupons.get_active': { paramsTuple?: []; params?: {} }
    'customer_coupons.get_available': { paramsTuple?: []; params?: {} }
    'customer_coupons.claim_by_code': { paramsTuple?: []; params?: {} }
    'customer_coupons.claim': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'cart.index': { paramsTuple?: []; params?: {} }
    'cart.store': { paramsTuple?: []; params?: {} }
    'cart.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_cart_items.increment': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_cart_items.decrement': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_cart_items.check': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'releasing.index': { paramsTuple?: []; params?: {} }
    'releasing.store': { paramsTuple?: []; params?: {} }
    'customer_order_releases.get_order_releases': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_order_releases.upload_delivery_proof': { paramsTuple?: []; params?: {} }
    'customer_order_releases.confirm_delivery': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_order_releases.update_whereabouts': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_order_releases.cancel_transit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_order_releases.redispatch_delivery': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_order_releases.return_to_warehouse': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_order_releases.get_release_form': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_order_releases.get_delivery_receipt': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_order_releases.add_to_queue': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'warehouse_id': ParamValue} }
    'customer_order_releases.begin_processing': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_order_releases.cancel_processing': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_order_releases.cancel_queue': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'refund_requests.index': { paramsTuple?: []; params?: {} }
    'refund_requests.store': { paramsTuple?: []; params?: {} }
    'refund_requests.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'refund_requests.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'refund_requests.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'refund_requests.upload_image': { paramsTuple?: []; params?: {} }
    'refund_requests.approve': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'refund_requests.confirm_return': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'refund_requests.reject': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'refund_requests.confirm_payout': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'refund_requests.under_review': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'refund_requests.items.store': { paramsTuple: [ParamValue]; params: {'refund_request_id': ParamValue} }
    'refund_requests.items.update': { paramsTuple: [ParamValue,ParamValue]; params: {'refund_request_id': ParamValue,'id': ParamValue} }
    'refund_requests.items.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'refund_request_id': ParamValue,'id': ParamValue} }
    'discrepancy_reports.index': { paramsTuple?: []; params?: {} }
    'discrepancy_reports.store': { paramsTuple?: []; params?: {} }
    'discrepancy_reports.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'discrepancy_reports.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'discrepancy_reports.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'discrepancy_reports.upload_attachment': { paramsTuple?: []; params?: {} }
    'discrepancy_reports.approve': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'discrepancy_reports.reject': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'audit_logs.index': { paramsTuple?: []; params?: {} }
    'audit_logs.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'audit_logs.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'notifications.index': { paramsTuple?: []; params?: {} }
    'notifications.unread_count': { paramsTuple?: []; params?: {} }
    'notifications.mark_as_read': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'notifications.mark_all_as_read': { paramsTuple?: []; params?: {} }
    'notifications.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'wallets.index': { paramsTuple?: []; params?: {} }
    'wallets.top_up': { paramsTuple?: []; params?: {} }
    'wallets.withdraw': { paramsTuple?: []; params?: {} }
    'customer_payment_methods.index': { paramsTuple?: []; params?: {} }
    'customer_payment_methods.show_customer_methods': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_payment_methods.store': { paramsTuple?: []; params?: {} }
    'customer_payment_methods.auth': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_payment_methods.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_payment_methods.set_default': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'payment_approvals.index': { paramsTuple?: []; params?: {} }
    'payment_approvals.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'payment_approvals.decide': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'payment_approvals.resubmit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'suppliers.index': { paramsTuple?: []; params?: {} }
    'suppliers.store': { paramsTuple?: []; params?: {} }
    'suppliers.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'suppliers.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'suppliers.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'system_administrators.index': { paramsTuple?: []; params?: {} }
    'system_administrators.store': { paramsTuple?: []; params?: {} }
    'system_administrators.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'system_administrators.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'system_admins.reset_password': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'coupons.active_users': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'coupons.usage_history': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'coupons.index': { paramsTuple?: []; params?: {} }
    'coupons.store': { paramsTuple?: []; params?: {} }
    'coupons.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'coupons.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'coupons.give': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'value_coupons.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'value_coupons.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'percentage_coupons.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'percentage_coupons.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'events.index': { paramsTuple?: []; params?: {} }
    'events.store': { paramsTuple?: []; params?: {} }
    'events.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'events.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'events.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'events.get_by_status': { paramsTuple: [ParamValue]; params: {'status': ParamValue} }
    'events.toggle_status': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'point_settings.index': { paramsTuple?: []; params?: {} }
    'point_settings.store': { paramsTuple?: []; params?: {} }
    'point_settings.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'point_settings.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'point_settings.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'point_settings.toggle_status': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'brand_settings.update': { paramsTuple?: []; params?: {} }
    'brand_settings.upload_asset': { paramsTuple?: []; params?: {} }
    'brand_settings.upload_favicon': { paramsTuple?: []; params?: {} }
    'permissions.index': { paramsTuple?: []; params?: {} }
    'roles.index_names': { paramsTuple?: []; params?: {} }
    'roles.index': { paramsTuple?: []; params?: {} }
    'roles.store': { paramsTuple?: []; params?: {} }
    'roles.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'roles.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'roles.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'budgetings.summary': { paramsTuple?: []; params?: {} }
    'budgeting.index': { paramsTuple?: []; params?: {} }
    'budgeting.store': { paramsTuple?: []; params?: {} }
    'budgeting.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'budgeting.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'budgeting.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'conversations.my_active': { paramsTuple?: []; params?: {} }
    'conversations.index': { paramsTuple?: []; params?: {} }
    'conversations.store': { paramsTuple?: []; params?: {} }
    'conversations.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'conversations.close': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'conversations.block': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'conversations.unblock': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'conversations.pin': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'conversations.unpin': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'conversations.stream': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'messages.index': { paramsTuple: [ParamValue]; params: {'conversation_id': ParamValue} }
    'messages.store': { paramsTuple: [ParamValue]; params: {'conversation_id': ParamValue} }
    'messages.get_sender_name': { paramsTuple: [ParamValue,ParamValue]; params: {'conversation_id': ParamValue,'message_id': ParamValue} }
    'messages.typing': { paramsTuple: [ParamValue]; params: {'conversation_id': ParamValue} }
    'messages.mark_as_read': { paramsTuple: [ParamValue]; params: {'conversation_id': ParamValue} }
    'attachments.store': { paramsTuple: [ParamValue]; params: {'message_id': ParamValue} }
    'facebook_pages.index': { paramsTuple?: []; params?: {} }
    'facebook_pages.store': { paramsTuple?: []; params?: {} }
    'facebook_pages.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'facebook_pages.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'facebook_pages.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.performance': { paramsTuple?: []; params?: {} }
    'sales.operational_kpis': { paramsTuple?: []; params?: {} }
    'sales.chart_data': { paramsTuple?: []; params?: {} }
    'sales.get_predictions': { paramsTuple?: []; params?: {} }
    'sales.get_predictions_status': { paramsTuple?: []; params?: {} }
    'sales.get_historical_demand': { paramsTuple?: []; params?: {} }
    'sales.update_stock_levels': { paramsTuple?: []; params?: {} }
    'sales.get_model_analytics': { paramsTuple?: []; params?: {} }
    'sales.download_dataset': { paramsTuple?: []; params?: {} }
    'sales.download_quarterly_report': { paramsTuple?: []; params?: {} }
    'health_checks.live': { paramsTuple?: []; params?: {} }
    'health_checks.ready': { paramsTuple?: []; params?: {} }
  }
  GET: {
    'drive.fs.serve': { paramsTuple: [...ParamValue[]]; params: {'*': ParamValue[]} }
    'event_stream': { paramsTuple?: []; params?: {} }
    'auth.status': { paramsTuple?: []; params?: {} }
    'auth.verify_email': { paramsTuple?: []; params?: {} }
    'auth.send_reset_password_email': { paramsTuple: [ParamValue]; params: {'email': ParamValue} }
    'auth.validate_reset_token': { paramsTuple?: []; params?: {} }
    'seo.sitemap': { paramsTuple?: []; params?: {} }
    'seo.robots': { paramsTuple?: []; params?: {} }
    'facebook_webhooks.verify': { paramsTuple?: []; params?: {} }
    'auth.redirect': { paramsTuple: [ParamValue]; params: {'provider': ParamValue} }
    'auth.callback': { paramsTuple: [ParamValue]; params: {'provider': ParamValue} }
    'categories.index': { paramsTuple?: []; params?: {} }
    'categories.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'categories.variations': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'categories.show_by_slug': { paramsTuple: [ParamValue]; params: {'slug': ParamValue} }
    'sub_categories.index': { paramsTuple: [ParamValue]; params: {'category_id': ParamValue} }
    'products.index': { paramsTuple?: []; params?: {} }
    'products.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.show_by_slug': { paramsTuple: [ParamValue]; params: {'slug': ParamValue} }
    'variations.index': { paramsTuple: [ParamValue]; params: {'product_id': ParamValue} }
    'variations.show': { paramsTuple: [ParamValue,ParamValue]; params: {'product_id': ParamValue,'id': ParamValue} }
    'variations.get_stocks': { paramsTuple?: []; params?: {} }
    'brand_settings.index': { paramsTuple?: []; params?: {} }
    'auth.me': { paramsTuple?: []; params?: {} }
    'portal_badges.index': { paramsTuple?: []; params?: {} }
    'auth.two_factor_setup': { paramsTuple?: []; params?: {} }
    'addresses.get_countries': { paramsTuple?: []; params?: {} }
    'addresses.get_provinces': { paramsTuple?: []; params?: {} }
    'addresses.get_cities_municipalities': { paramsTuple?: []; params?: {} }
    'customer_order_releases.stream': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_order_releases.get_queue': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.index': { paramsTuple?: []; params?: {} }
    'customers.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.show_addresses': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_product_discounts.index': { paramsTuple: [ParamValue]; params: {'customer_id': ParamValue} }
    'guest_customers.index': { paramsTuple?: []; params?: {} }
    'guest_customers.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'warehouse.prices.show': { paramsTuple: [ParamValue,ParamValue]; params: {'warehouse_id': ParamValue,'id': ParamValue} }
    'quotations.download_pdf': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'quotations.download_delivery_receipt_pdf': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'quotations.items.show': { paramsTuple: [ParamValue,ParamValue]; params: {'quotation_id': ParamValue,'id': ParamValue} }
    'employees.index_names': { paramsTuple?: []; params?: {} }
    'employees.index': { paramsTuple?: []; params?: {} }
    'employees.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'employees.temporary_roles': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'warehouses.for_fulfillment': { paramsTuple?: []; params?: {} }
    'warehouses.my_warehouses': { paramsTuple?: []; params?: {} }
    'customer_order_releases.get_eligible_checkers': { paramsTuple: [ParamValue]; params: {'warehouse_id': ParamValue} }
    'warehouses.index': { paramsTuple?: []; params?: {} }
    'warehouses.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shipping_zones.get_assigned_cities': { paramsTuple?: []; params?: {} }
    'shipping_zones.index': { paramsTuple?: []; params?: {} }
    'shipping_zones.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'categories.attributes.values.index': { paramsTuple: [ParamValue,ParamValue]; params: {'category_id': ParamValue,'attribute_id': ParamValue} }
    'return_policies.index': { paramsTuple?: []; params?: {} }
    'return_policies.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'inventory_reports.summary': { paramsTuple?: []; params?: {} }
    'inventory_reports.ledger': { paramsTuple?: []; params?: {} }
    'inventory_reports.pdf': { paramsTuple?: []; params?: {} }
    'inventory_reports.export': { paramsTuple?: []; params?: {} }
    'inventory_movement_reports.summary': { paramsTuple?: []; params?: {} }
    'inventory_movement_reports.ledger': { paramsTuple?: []; params?: {} }
    'inventory_movement_reports.pdf': { paramsTuple?: []; params?: {} }
    'inventory_movement_reports.export': { paramsTuple?: []; params?: {} }
    'inventory.snapshot_dates': { paramsTuple?: []; params?: {} }
    'warehouse.inventory.snapshot_dates': { paramsTuple: [ParamValue]; params: {'warehouse_id': ParamValue} }
    'inventory.category_summary': { paramsTuple?: []; params?: {} }
    'warehouse.inventory.category_summary': { paramsTuple: [ParamValue]; params: {'warehouse_id': ParamValue} }
    'inventories.index': { paramsTuple?: []; params?: {} }
    'inventories.get_stock_movements': { paramsTuple?: []; params?: {} }
    'supplier_stocks.index': { paramsTuple?: []; params?: {} }
    'supplier_stocks.show': { paramsTuple: [ParamValue]; params: {'variationId': ParamValue} }
    'inventories.show_global': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'warehouse.inventory.index': { paramsTuple: [ParamValue]; params: {'warehouse_id': ParamValue} }
    'warehouse.inventory.show': { paramsTuple: [ParamValue,ParamValue]; params: {'warehouse_id': ParamValue,'id': ParamValue} }
    'inventory_orders.index': { paramsTuple?: []; params?: {} }
    'inventory_orders.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'undelivered_purchase_order_items.index': { paramsTuple?: []; params?: {} }
    'purchase_requisitions.index': { paramsTuple?: []; params?: {} }
    'purchase_requisitions.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchase_requisitions.download': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'adjustments.index': { paramsTuple?: []; params?: {} }
    'adjustments.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_orders.index': { paramsTuple?: []; params?: {} }
    'customer_orders.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_coupons.get_active': { paramsTuple?: []; params?: {} }
    'customer_coupons.get_available': { paramsTuple?: []; params?: {} }
    'cart.index': { paramsTuple?: []; params?: {} }
    'releasing.index': { paramsTuple?: []; params?: {} }
    'customer_order_releases.get_order_releases': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_order_releases.get_release_form': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_order_releases.get_delivery_receipt': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'refund_requests.index': { paramsTuple?: []; params?: {} }
    'refund_requests.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'discrepancy_reports.index': { paramsTuple?: []; params?: {} }
    'discrepancy_reports.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'audit_logs.index': { paramsTuple?: []; params?: {} }
    'audit_logs.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'notifications.index': { paramsTuple?: []; params?: {} }
    'notifications.unread_count': { paramsTuple?: []; params?: {} }
    'wallets.index': { paramsTuple?: []; params?: {} }
    'customer_payment_methods.index': { paramsTuple?: []; params?: {} }
    'customer_payment_methods.show_customer_methods': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'payment_approvals.index': { paramsTuple?: []; params?: {} }
    'payment_approvals.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'suppliers.index': { paramsTuple?: []; params?: {} }
    'suppliers.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'system_administrators.index': { paramsTuple?: []; params?: {} }
    'system_administrators.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'coupons.active_users': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'coupons.usage_history': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'coupons.index': { paramsTuple?: []; params?: {} }
    'coupons.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'value_coupons.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'percentage_coupons.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'events.index': { paramsTuple?: []; params?: {} }
    'events.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'events.get_by_status': { paramsTuple: [ParamValue]; params: {'status': ParamValue} }
    'point_settings.index': { paramsTuple?: []; params?: {} }
    'point_settings.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'permissions.index': { paramsTuple?: []; params?: {} }
    'roles.index_names': { paramsTuple?: []; params?: {} }
    'roles.index': { paramsTuple?: []; params?: {} }
    'roles.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'budgetings.summary': { paramsTuple?: []; params?: {} }
    'budgeting.index': { paramsTuple?: []; params?: {} }
    'budgeting.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'conversations.my_active': { paramsTuple?: []; params?: {} }
    'conversations.index': { paramsTuple?: []; params?: {} }
    'conversations.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'conversations.stream': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'messages.index': { paramsTuple: [ParamValue]; params: {'conversation_id': ParamValue} }
    'messages.get_sender_name': { paramsTuple: [ParamValue,ParamValue]; params: {'conversation_id': ParamValue,'message_id': ParamValue} }
    'facebook_pages.index': { paramsTuple?: []; params?: {} }
    'facebook_pages.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.performance': { paramsTuple?: []; params?: {} }
    'sales.operational_kpis': { paramsTuple?: []; params?: {} }
    'sales.chart_data': { paramsTuple?: []; params?: {} }
    'sales.get_predictions': { paramsTuple?: []; params?: {} }
    'sales.get_predictions_status': { paramsTuple?: []; params?: {} }
    'sales.get_historical_demand': { paramsTuple?: []; params?: {} }
    'sales.get_model_analytics': { paramsTuple?: []; params?: {} }
    'sales.download_dataset': { paramsTuple?: []; params?: {} }
    'sales.download_quarterly_report': { paramsTuple?: []; params?: {} }
    'health_checks.live': { paramsTuple?: []; params?: {} }
    'health_checks.ready': { paramsTuple?: []; params?: {} }
  }
  HEAD: {
    'drive.fs.serve': { paramsTuple: [...ParamValue[]]; params: {'*': ParamValue[]} }
    'event_stream': { paramsTuple?: []; params?: {} }
    'auth.status': { paramsTuple?: []; params?: {} }
    'auth.verify_email': { paramsTuple?: []; params?: {} }
    'auth.send_reset_password_email': { paramsTuple: [ParamValue]; params: {'email': ParamValue} }
    'auth.validate_reset_token': { paramsTuple?: []; params?: {} }
    'seo.sitemap': { paramsTuple?: []; params?: {} }
    'seo.robots': { paramsTuple?: []; params?: {} }
    'facebook_webhooks.verify': { paramsTuple?: []; params?: {} }
    'auth.redirect': { paramsTuple: [ParamValue]; params: {'provider': ParamValue} }
    'auth.callback': { paramsTuple: [ParamValue]; params: {'provider': ParamValue} }
    'categories.index': { paramsTuple?: []; params?: {} }
    'categories.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'categories.variations': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'categories.show_by_slug': { paramsTuple: [ParamValue]; params: {'slug': ParamValue} }
    'sub_categories.index': { paramsTuple: [ParamValue]; params: {'category_id': ParamValue} }
    'products.index': { paramsTuple?: []; params?: {} }
    'products.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.show_by_slug': { paramsTuple: [ParamValue]; params: {'slug': ParamValue} }
    'variations.index': { paramsTuple: [ParamValue]; params: {'product_id': ParamValue} }
    'variations.show': { paramsTuple: [ParamValue,ParamValue]; params: {'product_id': ParamValue,'id': ParamValue} }
    'variations.get_stocks': { paramsTuple?: []; params?: {} }
    'brand_settings.index': { paramsTuple?: []; params?: {} }
    'auth.me': { paramsTuple?: []; params?: {} }
    'portal_badges.index': { paramsTuple?: []; params?: {} }
    'auth.two_factor_setup': { paramsTuple?: []; params?: {} }
    'addresses.get_countries': { paramsTuple?: []; params?: {} }
    'addresses.get_provinces': { paramsTuple?: []; params?: {} }
    'addresses.get_cities_municipalities': { paramsTuple?: []; params?: {} }
    'customer_order_releases.stream': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_order_releases.get_queue': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.index': { paramsTuple?: []; params?: {} }
    'customers.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.show_addresses': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_product_discounts.index': { paramsTuple: [ParamValue]; params: {'customer_id': ParamValue} }
    'guest_customers.index': { paramsTuple?: []; params?: {} }
    'guest_customers.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'warehouse.prices.show': { paramsTuple: [ParamValue,ParamValue]; params: {'warehouse_id': ParamValue,'id': ParamValue} }
    'quotations.download_pdf': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'quotations.download_delivery_receipt_pdf': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'quotations.items.show': { paramsTuple: [ParamValue,ParamValue]; params: {'quotation_id': ParamValue,'id': ParamValue} }
    'employees.index_names': { paramsTuple?: []; params?: {} }
    'employees.index': { paramsTuple?: []; params?: {} }
    'employees.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'employees.temporary_roles': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'warehouses.for_fulfillment': { paramsTuple?: []; params?: {} }
    'warehouses.my_warehouses': { paramsTuple?: []; params?: {} }
    'customer_order_releases.get_eligible_checkers': { paramsTuple: [ParamValue]; params: {'warehouse_id': ParamValue} }
    'warehouses.index': { paramsTuple?: []; params?: {} }
    'warehouses.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shipping_zones.get_assigned_cities': { paramsTuple?: []; params?: {} }
    'shipping_zones.index': { paramsTuple?: []; params?: {} }
    'shipping_zones.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'categories.attributes.values.index': { paramsTuple: [ParamValue,ParamValue]; params: {'category_id': ParamValue,'attribute_id': ParamValue} }
    'return_policies.index': { paramsTuple?: []; params?: {} }
    'return_policies.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'inventory_reports.summary': { paramsTuple?: []; params?: {} }
    'inventory_reports.ledger': { paramsTuple?: []; params?: {} }
    'inventory_reports.pdf': { paramsTuple?: []; params?: {} }
    'inventory_reports.export': { paramsTuple?: []; params?: {} }
    'inventory_movement_reports.summary': { paramsTuple?: []; params?: {} }
    'inventory_movement_reports.ledger': { paramsTuple?: []; params?: {} }
    'inventory_movement_reports.pdf': { paramsTuple?: []; params?: {} }
    'inventory_movement_reports.export': { paramsTuple?: []; params?: {} }
    'inventory.snapshot_dates': { paramsTuple?: []; params?: {} }
    'warehouse.inventory.snapshot_dates': { paramsTuple: [ParamValue]; params: {'warehouse_id': ParamValue} }
    'inventory.category_summary': { paramsTuple?: []; params?: {} }
    'warehouse.inventory.category_summary': { paramsTuple: [ParamValue]; params: {'warehouse_id': ParamValue} }
    'inventories.index': { paramsTuple?: []; params?: {} }
    'inventories.get_stock_movements': { paramsTuple?: []; params?: {} }
    'supplier_stocks.index': { paramsTuple?: []; params?: {} }
    'supplier_stocks.show': { paramsTuple: [ParamValue]; params: {'variationId': ParamValue} }
    'inventories.show_global': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'warehouse.inventory.index': { paramsTuple: [ParamValue]; params: {'warehouse_id': ParamValue} }
    'warehouse.inventory.show': { paramsTuple: [ParamValue,ParamValue]; params: {'warehouse_id': ParamValue,'id': ParamValue} }
    'inventory_orders.index': { paramsTuple?: []; params?: {} }
    'inventory_orders.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'undelivered_purchase_order_items.index': { paramsTuple?: []; params?: {} }
    'purchase_requisitions.index': { paramsTuple?: []; params?: {} }
    'purchase_requisitions.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchase_requisitions.download': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'adjustments.index': { paramsTuple?: []; params?: {} }
    'adjustments.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_orders.index': { paramsTuple?: []; params?: {} }
    'customer_orders.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_coupons.get_active': { paramsTuple?: []; params?: {} }
    'customer_coupons.get_available': { paramsTuple?: []; params?: {} }
    'cart.index': { paramsTuple?: []; params?: {} }
    'releasing.index': { paramsTuple?: []; params?: {} }
    'customer_order_releases.get_order_releases': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_order_releases.get_release_form': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_order_releases.get_delivery_receipt': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'refund_requests.index': { paramsTuple?: []; params?: {} }
    'refund_requests.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'discrepancy_reports.index': { paramsTuple?: []; params?: {} }
    'discrepancy_reports.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'audit_logs.index': { paramsTuple?: []; params?: {} }
    'audit_logs.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'notifications.index': { paramsTuple?: []; params?: {} }
    'notifications.unread_count': { paramsTuple?: []; params?: {} }
    'wallets.index': { paramsTuple?: []; params?: {} }
    'customer_payment_methods.index': { paramsTuple?: []; params?: {} }
    'customer_payment_methods.show_customer_methods': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'payment_approvals.index': { paramsTuple?: []; params?: {} }
    'payment_approvals.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'suppliers.index': { paramsTuple?: []; params?: {} }
    'suppliers.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'system_administrators.index': { paramsTuple?: []; params?: {} }
    'system_administrators.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'coupons.active_users': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'coupons.usage_history': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'coupons.index': { paramsTuple?: []; params?: {} }
    'coupons.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'value_coupons.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'percentage_coupons.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'events.index': { paramsTuple?: []; params?: {} }
    'events.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'events.get_by_status': { paramsTuple: [ParamValue]; params: {'status': ParamValue} }
    'point_settings.index': { paramsTuple?: []; params?: {} }
    'point_settings.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'permissions.index': { paramsTuple?: []; params?: {} }
    'roles.index_names': { paramsTuple?: []; params?: {} }
    'roles.index': { paramsTuple?: []; params?: {} }
    'roles.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'budgetings.summary': { paramsTuple?: []; params?: {} }
    'budgeting.index': { paramsTuple?: []; params?: {} }
    'budgeting.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'conversations.my_active': { paramsTuple?: []; params?: {} }
    'conversations.index': { paramsTuple?: []; params?: {} }
    'conversations.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'conversations.stream': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'messages.index': { paramsTuple: [ParamValue]; params: {'conversation_id': ParamValue} }
    'messages.get_sender_name': { paramsTuple: [ParamValue,ParamValue]; params: {'conversation_id': ParamValue,'message_id': ParamValue} }
    'facebook_pages.index': { paramsTuple?: []; params?: {} }
    'facebook_pages.show': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.performance': { paramsTuple?: []; params?: {} }
    'sales.operational_kpis': { paramsTuple?: []; params?: {} }
    'sales.chart_data': { paramsTuple?: []; params?: {} }
    'sales.get_predictions': { paramsTuple?: []; params?: {} }
    'sales.get_predictions_status': { paramsTuple?: []; params?: {} }
    'sales.get_historical_demand': { paramsTuple?: []; params?: {} }
    'sales.get_model_analytics': { paramsTuple?: []; params?: {} }
    'sales.download_dataset': { paramsTuple?: []; params?: {} }
    'sales.download_quarterly_report': { paramsTuple?: []; params?: {} }
    'health_checks.live': { paramsTuple?: []; params?: {} }
    'health_checks.ready': { paramsTuple?: []; params?: {} }
  }
  POST: {
    'subscribe': { paramsTuple?: []; params?: {} }
    'unsubscribe': { paramsTuple?: []; params?: {} }
    'auth.register': { paramsTuple?: []; params?: {} }
    'auth.check_email': { paramsTuple?: []; params?: {} }
    'auth.employee_login': { paramsTuple?: []; params?: {} }
    'auth.customer_login': { paramsTuple?: []; params?: {} }
    'auth.root_login': { paramsTuple?: []; params?: {} }
    'auth.two_factor_challenge': { paramsTuple?: []; params?: {} }
    'auth.restore': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'auth.resend_verification_email': { paramsTuple?: []; params?: {} }
    'xendit_webhooks.receive': { paramsTuple?: []; params?: {} }
    'xendit_webhooks.receive_payment_method': { paramsTuple?: []; params?: {} }
    'facebook_webhooks.receive': { paramsTuple?: []; params?: {} }
    'variations.pickup_availability': { paramsTuple?: []; params?: {} }
    'shipping_zones.calculate_fee': { paramsTuple?: []; params?: {} }
    'auth.logout': { paramsTuple?: []; params?: {} }
    'auth.send_verification_email': { paramsTuple?: []; params?: {} }
    'auth.two_factor_confirm': { paramsTuple?: []; params?: {} }
    'customers.store_address': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_product_discounts.store': { paramsTuple: [ParamValue]; params: {'customer_id': ParamValue} }
    'guest_customers.store': { paramsTuple?: []; params?: {} }
    'customer_socials.store': { paramsTuple?: []; params?: {} }
    'customer_socials.store_for_customer': { paramsTuple: [ParamValue]; params: {'customer_id': ParamValue} }
    'quotations.store': { paramsTuple?: []; params?: {} }
    'quotations.items.store': { paramsTuple: [ParamValue]; params: {'quotation_id': ParamValue} }
    'employees.store': { paramsTuple?: []; params?: {} }
    'employees.assign_temporary_role': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'employees.revoke_temporary_role': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'assignment_id': ParamValue} }
    'warehouses.store': { paramsTuple?: []; params?: {} }
    'shipping_zones.store': { paramsTuple?: []; params?: {} }
    'shipping_zones.assign_cities': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'categories.store': { paramsTuple?: []; params?: {} }
    'categories.sub_categories.store': { paramsTuple: [ParamValue]; params: {'category_id': ParamValue} }
    'categories.attributes.store': { paramsTuple: [ParamValue]; params: {'category_id': ParamValue} }
    'categories.attributes.values.store': { paramsTuple: [ParamValue,ParamValue]; params: {'category_id': ParamValue,'attribute_id': ParamValue} }
    'return_policies.store': { paramsTuple?: []; params?: {} }
    'products.store': { paramsTuple?: []; params?: {} }
    'products.images.store': { paramsTuple: [ParamValue]; params: {'product_id': ParamValue} }
    'products.variations.store': { paramsTuple: [ParamValue]; params: {'product_id': ParamValue} }
    'inventory_orders.upload_attachment': { paramsTuple?: []; params?: {} }
    'inventory_orders.items.store': { paramsTuple: [ParamValue]; params: {'inventory_order_id': ParamValue} }
    'purchase_orders.store': { paramsTuple?: []; params?: {} }
    'purchase_orders.confirm': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchase_requisitions.store': { paramsTuple?: []; params?: {} }
    'transfer_orders.store': { paramsTuple?: []; params?: {} }
    'transfer_orders.confirm': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'inventory_orders.confirm': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'inventory_orders.finalize': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'adjustments.store': { paramsTuple?: []; params?: {} }
    'adjustments.upload_attachment': { paramsTuple?: []; params?: {} }
    'customer_orders.store': { paramsTuple?: []; params?: {} }
    'customer_orders.submit_payment_proof': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_coupons.claim_by_code': { paramsTuple?: []; params?: {} }
    'customer_coupons.claim': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'cart.store': { paramsTuple?: []; params?: {} }
    'releasing.store': { paramsTuple?: []; params?: {} }
    'customer_order_releases.upload_delivery_proof': { paramsTuple?: []; params?: {} }
    'customer_order_releases.confirm_delivery': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_order_releases.cancel_transit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_order_releases.redispatch_delivery': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_order_releases.return_to_warehouse': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_order_releases.add_to_queue': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'warehouse_id': ParamValue} }
    'refund_requests.store': { paramsTuple?: []; params?: {} }
    'refund_requests.upload_image': { paramsTuple?: []; params?: {} }
    'refund_requests.items.store': { paramsTuple: [ParamValue]; params: {'refund_request_id': ParamValue} }
    'discrepancy_reports.store': { paramsTuple?: []; params?: {} }
    'discrepancy_reports.upload_attachment': { paramsTuple?: []; params?: {} }
    'wallets.top_up': { paramsTuple?: []; params?: {} }
    'wallets.withdraw': { paramsTuple?: []; params?: {} }
    'customer_payment_methods.store': { paramsTuple?: []; params?: {} }
    'customer_payment_methods.auth': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'payment_approvals.resubmit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'suppliers.store': { paramsTuple?: []; params?: {} }
    'system_administrators.store': { paramsTuple?: []; params?: {} }
    'coupons.store': { paramsTuple?: []; params?: {} }
    'coupons.give': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'events.store': { paramsTuple?: []; params?: {} }
    'point_settings.store': { paramsTuple?: []; params?: {} }
    'brand_settings.upload_asset': { paramsTuple?: []; params?: {} }
    'brand_settings.upload_favicon': { paramsTuple?: []; params?: {} }
    'roles.store': { paramsTuple?: []; params?: {} }
    'budgeting.store': { paramsTuple?: []; params?: {} }
    'conversations.store': { paramsTuple?: []; params?: {} }
    'conversations.pin': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'messages.store': { paramsTuple: [ParamValue]; params: {'conversation_id': ParamValue} }
    'messages.typing': { paramsTuple: [ParamValue]; params: {'conversation_id': ParamValue} }
    'attachments.store': { paramsTuple: [ParamValue]; params: {'message_id': ParamValue} }
    'facebook_pages.store': { paramsTuple?: []; params?: {} }
  }
  PATCH: {
    'auth.reset_password': { paramsTuple?: []; params?: {} }
    'auth.change_password': { paramsTuple?: []; params?: {} }
    'customers.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.update_address': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'address_id': ParamValue} }
    'customers.set_shipping_address': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'address_id': ParamValue} }
    'customers.set_billing_address': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'address_id': ParamValue} }
    'customer_discounts.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_product_discounts.update': { paramsTuple: [ParamValue,ParamValue]; params: {'customer_id': ParamValue,'variation_id': ParamValue} }
    'customer_product_discounts.approve': { paramsTuple: [ParamValue,ParamValue]; params: {'customer_id': ParamValue,'variation_id': ParamValue} }
    'customer_product_discounts.reject': { paramsTuple: [ParamValue,ParamValue]; params: {'customer_id': ParamValue,'variation_id': ParamValue} }
    'customer_notes.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'guest_customers.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_socials.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'warehouse.prices.update': { paramsTuple: [ParamValue,ParamValue]; params: {'warehouse_id': ParamValue,'id': ParamValue} }
    'quotations.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'quotations.confirm': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'quotations.items.update': { paramsTuple: [ParamValue,ParamValue]; params: {'quotation_id': ParamValue,'id': ParamValue} }
    'employees.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'employees.update_role': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'role_id': ParamValue} }
    'employees.update_temporary_role': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'assignment_id': ParamValue} }
    'employees.reset_password': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'employees.set_active': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'employees.set_inactive': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'warehouses.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'warehouses.assign_staff': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'warehouses.restore': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'warehouses.toggle_status': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'warehouses.set_default': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shipping_zones.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'categories.update_name': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'categories.restore': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'categories.update_unit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'categories.update_item_class': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'categories.sub_categories.update': { paramsTuple: [ParamValue,ParamValue]; params: {'category_id': ParamValue,'id': ParamValue} }
    'categories.attributes.update': { paramsTuple: [ParamValue,ParamValue]; params: {'category_id': ParamValue,'id': ParamValue} }
    'categories.attributes.values.update': { paramsTuple: [ParamValue,ParamValue,ParamValue]; params: {'category_id': ParamValue,'attribute_id': ParamValue,'id': ParamValue} }
    'return_policies.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.restore': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.update_associated_variation': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'variation_id': ParamValue} }
    'products.update_return_policy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.update_default_variation': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'variation_id': ParamValue} }
    'products.update_description': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.update_increment': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'product_images.set_default_image': { paramsTuple: [ParamValue,ParamValue]; params: {'product_id': ParamValue,'id': ParamValue} }
    'products.variations.update': { paramsTuple: [ParamValue,ParamValue]; params: {'product_id': ParamValue,'id': ParamValue} }
    'variations.restore': { paramsTuple: [ParamValue,ParamValue]; params: {'product_id': ParamValue,'id': ParamValue} }
    'variations.set_image': { paramsTuple: [ParamValue,ParamValue,ParamValue]; params: {'product_id': ParamValue,'id': ParamValue,'image_id': ParamValue} }
    'variations.remove_image': { paramsTuple: [ParamValue,ParamValue]; params: {'product_id': ParamValue,'id': ParamValue} }
    'variations.set_price': { paramsTuple: [ParamValue,ParamValue]; params: {'product_id': ParamValue,'id': ParamValue} }
    'variations.toggle_availability': { paramsTuple: [ParamValue,ParamValue]; params: {'product_id': ParamValue,'id': ParamValue} }
    'inventories.update_threshold': { paramsTuple: [ParamValue,ParamValue]; params: {'warehouse_id': ParamValue,'id': ParamValue} }
    'inventories.toggle_availability': { paramsTuple: [ParamValue,ParamValue]; params: {'warehouse_id': ParamValue,'id': ParamValue} }
    'inventory_orders.items.update': { paramsTuple: [ParamValue,ParamValue]; params: {'inventory_order_id': ParamValue,'id': ParamValue} }
    'purchase_orders.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchase_orders.update_purchase_order_items': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchase_orders.mark_as_paid': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'suppliers.adjust_credit': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'undelivered_purchase_order_items.add': { paramsTuple?: []; params?: {} }
    'undelivered_purchase_order_items.decrease': { paramsTuple?: []; params?: {} }
    'purchase_requisitions.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'transfer_orders.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'transfer_orders.update_items': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'adjustments.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'adjustments.approve': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'adjustments.reject': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_orders.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_orders.cancel_request': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_orders.approve_cancel_request': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_orders.confirm_cancel_request': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_cart_items.increment': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_cart_items.decrement': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_cart_items.check': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_order_releases.update_whereabouts': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_order_releases.begin_processing': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_order_releases.cancel_processing': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_order_releases.cancel_queue': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'refund_requests.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'refund_requests.approve': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'refund_requests.confirm_return': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'refund_requests.reject': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'refund_requests.confirm_payout': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'refund_requests.under_review': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'refund_requests.items.update': { paramsTuple: [ParamValue,ParamValue]; params: {'refund_request_id': ParamValue,'id': ParamValue} }
    'discrepancy_reports.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'discrepancy_reports.approve': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'discrepancy_reports.reject': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'notifications.mark_as_read': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'notifications.mark_all_as_read': { paramsTuple?: []; params?: {} }
    'customer_payment_methods.set_default': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'payment_approvals.decide': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'suppliers.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'system_admins.reset_password': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'value_coupons.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'percentage_coupons.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'events.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'events.toggle_status': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'point_settings.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'point_settings.toggle_status': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'roles.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'budgeting.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'conversations.close': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'conversations.block': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'conversations.unblock': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'messages.mark_as_read': { paramsTuple: [ParamValue]; params: {'conversation_id': ParamValue} }
    'facebook_pages.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  DELETE: {
    'auth.two_factor_disable': { paramsTuple?: []; params?: {} }
    'auth.admin_remove_two_factor': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customers.destroy_address': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'address_id': ParamValue} }
    'customer_discounts.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_product_discounts.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'customer_id': ParamValue,'variation_id': ParamValue} }
    'customer_notes.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'guest_customers.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_socials.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'quotations.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'quotations.items.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'quotation_id': ParamValue,'id': ParamValue} }
    'employees.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'warehouses.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shipping_zones.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shipping_zones.remove_city': { paramsTuple: [ParamValue,ParamValue]; params: {'id': ParamValue,'city_code': ParamValue} }
    'categories.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'categories.sub_categories.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'category_id': ParamValue,'id': ParamValue} }
    'categories.attributes.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'category_id': ParamValue,'id': ParamValue} }
    'categories.attributes.values.destroy': { paramsTuple: [ParamValue,ParamValue,ParamValue]; params: {'category_id': ParamValue,'attribute_id': ParamValue,'id': ParamValue} }
    'return_policies.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.images.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'product_id': ParamValue,'id': ParamValue} }
    'products.variations.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'product_id': ParamValue,'id': ParamValue} }
    'inventory_orders.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'inventory_orders.items.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'inventory_order_id': ParamValue,'id': ParamValue} }
    'purchase_requisitions.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'adjustments.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'cart.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'refund_requests.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'refund_requests.items.destroy': { paramsTuple: [ParamValue,ParamValue]; params: {'refund_request_id': ParamValue,'id': ParamValue} }
    'discrepancy_reports.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'audit_logs.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'notifications.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_payment_methods.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'suppliers.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'system_administrators.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'coupons.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'events.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'point_settings.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'roles.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'budgeting.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'conversations.unpin': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'facebook_pages.destroy': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
  }
  PUT: {
    'customers.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_discounts.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_notes.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'guest_customers.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'warehouse.prices.update': { paramsTuple: [ParamValue,ParamValue]; params: {'warehouse_id': ParamValue,'id': ParamValue} }
    'quotations.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'quotations.items.update': { paramsTuple: [ParamValue,ParamValue]; params: {'quotation_id': ParamValue,'id': ParamValue} }
    'employees.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'warehouses.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shipping_zones.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shipping_zones.set_cities': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'shipping_zones.update_rates': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'categories.sub_categories.update': { paramsTuple: [ParamValue,ParamValue]; params: {'category_id': ParamValue,'id': ParamValue} }
    'categories.attributes.update': { paramsTuple: [ParamValue,ParamValue]; params: {'category_id': ParamValue,'id': ParamValue} }
    'categories.attributes.values.update': { paramsTuple: [ParamValue,ParamValue,ParamValue]; params: {'category_id': ParamValue,'attribute_id': ParamValue,'id': ParamValue} }
    'return_policies.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'products.variations.update': { paramsTuple: [ParamValue,ParamValue]; params: {'product_id': ParamValue,'id': ParamValue} }
    'supplier_stocks.update': { paramsTuple: [ParamValue]; params: {'variationId': ParamValue} }
    'inventory_orders.items.update': { paramsTuple: [ParamValue,ParamValue]; params: {'inventory_order_id': ParamValue,'id': ParamValue} }
    'purchase_orders.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'purchase_requisitions.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'transfer_orders.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'adjustments.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'customer_orders.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'refund_requests.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'refund_requests.items.update': { paramsTuple: [ParamValue,ParamValue]; params: {'refund_request_id': ParamValue,'id': ParamValue} }
    'discrepancy_reports.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'suppliers.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'value_coupons.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'percentage_coupons.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'events.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'point_settings.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'brand_settings.update': { paramsTuple?: []; params?: {} }
    'roles.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'budgeting.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'facebook_pages.update': { paramsTuple: [ParamValue]; params: {'id': ParamValue} }
    'sales.update_stock_levels': { paramsTuple?: []; params?: {} }
  }
}
declare module '@adonisjs/core/types/http' {
  export interface RoutesList extends ScannedRoutes {}
}