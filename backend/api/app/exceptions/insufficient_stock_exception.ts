import { Exception } from '@adonisjs/core/exceptions'

export default class InsufficientStockException extends Exception {
  static status = 422
  static code = 'E_INSUFFICIENT_STOCK'

  constructor(
    public warehouseId: string,
    public variationId: number,
    public supply: string,
    public available: number,
    public requested: number
  ) {
    super(
      `Insufficient stock for variation ${variationId} in warehouse ${warehouseId} (${supply}): ` +
        `${available} available, ${requested} requested`,
      { status: 422, code: 'E_INSUFFICIENT_STOCK' }
    )
  }
}
