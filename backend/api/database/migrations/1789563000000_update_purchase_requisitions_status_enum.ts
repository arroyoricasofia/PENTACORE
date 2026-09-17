import { BaseSchema } from '@adonisjs/lucid/schema'
import { PurchaseRequisitionStatus } from '@pentacore/models'

export default class extends BaseSchema {
  protected tableName = 'purchase_requisitions'

  async up() {
    await this.db.rawQuery(`
      ALTER TABLE ${this.tableName}
      DROP CONSTRAINT IF EXISTS purchase_requisitions_status_check;
    `)

    const statuses = Object.values(PurchaseRequisitionStatus)
      .map((s) => `'${s}'`)
      .join(', ')

    await this.db.rawQuery(`
      ALTER TABLE ${this.tableName}
      ADD CONSTRAINT purchase_requisitions_status_check
      CHECK (status IN (${statuses}));
    `)
  }

  async down() {
    await this.db.rawQuery(`
      ALTER TABLE ${this.tableName}
      DROP CONSTRAINT IF EXISTS purchase_requisitions_status_check;
    `)

    await this.db.rawQuery(`
      ALTER TABLE ${this.tableName}
      ADD CONSTRAINT purchase_requisitions_status_check
      CHECK (status IN ('pending', 'completed', 'cancelled'));
    `)
  }
}
