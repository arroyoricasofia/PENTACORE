import { Exception } from '@adonisjs/core/exceptions'

export default class BusinessException extends Exception {
  constructor(message: string, options?: { status?: number; code?: string }) {
    super(message, options)
  }
}
