import { BaseSchema } from '@adonisjs/lucid/schema'
import { PurchaseOrderType, PurchaseRequisitionStatus } from '@pentacore/models'

export default class extends BaseSchema {
  async up() {
    // 1. Create a temporary staging table to resolve the 1:1 supplier mapping for each inventory order
    await this.db.rawQuery(`
      CREATE TEMPORARY TABLE temp_po_supplier_mapping AS
      SELECT 
        io.id AS inventory_order_id,
        io.warehouse_id,
        io.created_by,
        io.note,
        io.status,
        io.expected_pallets,
        io.expected_delivery_date,
        io.created_at,
        io.updated_at,
        gen_random_uuid() AS requisition_id,
        'PR-' || UPPER(SUBSTRING(io.id::text, 1, 8)) AS requisition_name,
        COALESCE(
          (
            SELECT wsb.supplier_id 
            FROM warehouse_stock_batches wsb 
            WHERE wsb.lot_number = 'LOT-' || UPPER(SUBSTRING(io.id::text, 1, 8))
            LIMIT 1
          ),
          (
            SELECT ss.supplier_id 
            FROM inventory_order_items ioi
            JOIN supplier_stocks ss ON ss.variation_id = ioi.variation_id
            WHERE ioi.inventory_order_id = io.id
            LIMIT 1
          ),
          (
            SELECT id FROM suppliers LIMIT 1
          )
        ) AS supplier_id
      FROM inventory_orders io
      WHERE io.type = 'purchase';
    `)

    // 2. Insert missing purchase_requisitions records
    await this.db.rawQuery(`
      INSERT INTO purchase_requisitions (
        id,
        name,
        warehouse_id,
        created_by,
        note,
        status,
        supplier_id,
        type,
        pallets,
        total_amount,
        expected_delivery_date,
        created_at,
        updated_at
      )
      SELECT 
        m.requisition_id,
        m.requisition_name,
        m.warehouse_id,
        m.created_by,
        m.note,
        CASE WHEN m.status = 'completed' THEN '${PurchaseRequisitionStatus.COMPLETED}' ELSE '${PurchaseRequisitionStatus.PENDING}' END,
        m.supplier_id,
        '${PurchaseOrderType.GENERAL_PURCHASE}',
        m.expected_pallets,
        COALESCE(
          (
            SELECT SUM(ioi.expected_amount * COALESCE(ss.price, 0))
            FROM inventory_order_items ioi
            LEFT JOIN supplier_stocks ss ON ss.variation_id = ioi.variation_id AND ss.supplier_id = m.supplier_id
            WHERE ioi.inventory_order_id = m.inventory_order_id
          ),
          0
        ),
        m.expected_delivery_date,
        m.created_at,
        m.updated_at
      FROM temp_po_supplier_mapping m
      ON CONFLICT (id) DO NOTHING;
    `)

    // 3. Insert purchase_requisition_items records
    await this.db.rawQuery(`
      INSERT INTO purchase_requisition_items (
        purchase_requisition_id,
        variation_id,
        amount,
        price
      )
      SELECT 
        m.requisition_id,
        ioi.variation_id,
        COALESCE(ioi.expected_amount, 0),
        COALESCE(ss.price, 0)
      FROM temp_po_supplier_mapping m
      JOIN inventory_order_items ioi ON ioi.inventory_order_id = m.inventory_order_id
      LEFT JOIN supplier_stocks ss ON ss.variation_id = ioi.variation_id AND ss.supplier_id = m.supplier_id;
    `)

    // 4. Insert purchase_orders records
    await this.db.rawQuery(`
      INSERT INTO purchase_orders (
        inventory_order_id,
        purchase_requisition_id,
        supplier_id,
        type,
        pallets,
        created_at,
        updated_at
      )
      SELECT 
        m.inventory_order_id,
        m.requisition_id,
        m.supplier_id,
        '${PurchaseOrderType.GENERAL_PURCHASE}',
        COALESCE(m.expected_pallets, 0),
        m.created_at,
        m.updated_at
      FROM temp_po_supplier_mapping m
      WHERE NOT EXISTS (
        SELECT 1 FROM purchase_orders po WHERE po.inventory_order_id = m.inventory_order_id
      );
    `)

    // Clean up temporary table
    await this.db.rawQuery(`DROP TABLE IF EXISTS temp_po_supplier_mapping;`)
  }

  async down() {
    await this.db.rawQuery(`
      DELETE FROM purchase_orders 
      WHERE purchase_requisition_id IN (
        SELECT id FROM purchase_requisitions WHERE name LIKE 'PR-%'
      );
    `)

    await this.db.rawQuery(`
      DELETE FROM purchase_requisition_items 
      WHERE purchase_requisition_id IN (
        SELECT id FROM purchase_requisitions WHERE name LIKE 'PR-%'
      );
    `)

    await this.db.rawQuery(`
      DELETE FROM purchase_requisitions 
      WHERE name LIKE 'PR-%';
    `)
  }
}
