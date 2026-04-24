import { type HttpContext } from '@adonisjs/core/http'

export interface AuditPayload {
  event: string
  auditableType: string
  auditableId?: string
  oldValues?: Record<string, unknown>
  newValues?: Record<string, unknown>
  ctx?: HttpContext
}
