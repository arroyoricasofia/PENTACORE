import { Exception } from '@adonisjs/core/exceptions'

export default class InsufficientStockException extends Exception {
  static status = 422
  static code = 'E_INSUFFICIENT_STOCK'

  constructor(
    public warehouse: string,
    public variation: string,
    public supply: string,
    public available: number,
    public requested: number
  ) {
    super(
      `Insufficient stock for variation ${variation} in warehouse ${warehouse} (${supply}): ` +
        `${available} available, ${requested} requested`,
      { status: 422, code: 'E_INSUFFICIENT_STOCK' }
    )
  }
}
