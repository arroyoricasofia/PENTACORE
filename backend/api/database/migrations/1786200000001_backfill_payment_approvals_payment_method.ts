import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'payment_approvals'

  async up() {
    // Backfill payment_method for wallet cash-in approvals that were created before
    // the paymentMethod field was wired up in WalletsService.topUp().
    // All historical wallet top-ups used the Direct bank-to-bank channel by default.
    await this.db.rawQuery(
      `UPDATE payment_approvals
       SET payment_method = 'DIRECT_BANK'
       WHERE payment_method IS NULL
         AND target_type = 'WALLET_CASH_IN'`
    )

    // Backfill payment_method for customer-order payment approvals.
    // DIRECT_BANK is the safe default for manual bank-transfer orders.
    await this.db.rawQuery(
      `UPDATE payment_approvals
       SET payment_method = 'DIRECT_BANK'
       WHERE payment_method IS NULL
         AND target_type = 'CUSTOMER_ORDER_PAYMENT'`
    )

    // Backfill payment_method for quotation payment approvals.
    await this.db.rawQuery(
      `UPDATE payment_approvals
       SET payment_method = 'DIRECT_BANK'
       WHERE payment_method IS NULL
         AND target_type = 'QUOTATION_PAYMENT'`
    )
  }

  async down() {
    // No rollback — we do not want to lose data that was legitimately set.
    // If needed, set payment_method = NULL for the affected rows manually.
  }
}
