import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'customer_activity_summaries'

  async up() {
    this.schema.createTable(this.tableName, (table) => {
      table.uuid('customer_id').primary().references('users.id').onDelete('CASCADE')
      table.timestamp('last_order_at', { useTz: true }).nullable()
      table.integer('order_count').notNullable().defaultTo(0)
      table.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(this.now())

      table.index(['last_order_at'])
    })

    this.schema.alterTable('customer_orders', (table) => {
      table.index(['user_id', 'created_at'], 'customer_orders_user_created_at_index')
    })

    this.defer(async (db) => {
      await db.rawQuery(`
        INSERT INTO customer_activity_summaries (customer_id, last_order_at, order_count, updated_at)
        SELECT user_id, MAX(created_at), COUNT(*)::integer, NOW()
        FROM customer_orders
        WHERE user_id IS NOT NULL
        GROUP BY user_id
        ON CONFLICT (customer_id) DO UPDATE SET
          last_order_at = EXCLUDED.last_order_at,
          order_count = EXCLUDED.order_count,
          updated_at = NOW()
      `)

      await db.rawQuery(`
        CREATE OR REPLACE FUNCTION refresh_customer_activity_summary(target_user_id uuid)
        RETURNS void AS $$
        BEGIN
          IF target_user_id IS NULL THEN
            RETURN;
          END IF;

          -- Serialize refreshes for the same customer so concurrent orders cannot
          -- leave a stale aggregate behind.
          PERFORM pg_advisory_xact_lock(hashtext(target_user_id::text));

          DELETE FROM customer_activity_summaries WHERE customer_id = target_user_id;

          INSERT INTO customer_activity_summaries (customer_id, last_order_at, order_count, updated_at)
          SELECT target_user_id, MAX(created_at), COUNT(*)::integer, NOW()
          FROM customer_orders
          WHERE user_id = target_user_id
          HAVING COUNT(*) > 0;
        END;
        $$ LANGUAGE plpgsql;
      `)

      await db.rawQuery(`
        CREATE OR REPLACE FUNCTION sync_customer_activity_summary()
        RETURNS trigger AS $$
        BEGIN
          IF TG_OP = 'DELETE' THEN
            PERFORM refresh_customer_activity_summary(OLD.user_id);
            RETURN OLD;
          END IF;

          IF TG_OP = 'UPDATE' AND OLD.user_id IS DISTINCT FROM NEW.user_id THEN
            PERFORM refresh_customer_activity_summary(OLD.user_id);
          END IF;

          PERFORM refresh_customer_activity_summary(NEW.user_id);
          RETURN NEW;
        END;
        $$ LANGUAGE plpgsql;
      `)

      await db.rawQuery(`
        CREATE TRIGGER customer_orders_activity_summary_trigger
        AFTER INSERT OR DELETE OR UPDATE OF user_id, created_at ON customer_orders
        FOR EACH ROW EXECUTE FUNCTION sync_customer_activity_summary()
      `)
    })
  }

  async down() {
    this.defer(async (db) => {
      await db.rawQuery(
        'DROP TRIGGER IF EXISTS customer_orders_activity_summary_trigger ON customer_orders'
      )
      await db.rawQuery('DROP FUNCTION IF EXISTS sync_customer_activity_summary()')
      await db.rawQuery('DROP FUNCTION IF EXISTS refresh_customer_activity_summary(uuid)')
    })

    this.schema.alterTable('customer_orders', (table) => {
      table.dropIndex([], 'customer_orders_user_created_at_index')
    })
    this.schema.dropTable(this.tableName)
  }
}
