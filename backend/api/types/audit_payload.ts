import { type HttpContext } from '@adonisjs/core/http'

export interface AuditPayload {
  event: string
  auditableType: string
  auditableId?: number
  oldValues?: Record<string, unknown>
  newValues?: Record<string, unknown>
  ctx?: HttpContext
}
