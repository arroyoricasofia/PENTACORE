import { type AuditPayload } from '../../types/audit_payload.js'
import AuditLog from '#models/audit_log'
import type User from '#models/user'

export default class AuditService {
  async index(page: number = 1, pageSize: number = 20) {
    return AuditLog.query().orderBy('created_at', 'desc').paginate(page, pageSize)
  }

  async show(id: number) {
    return AuditLog.findOrFail(id)
  }

  async delete(id: number) {
    const auditLog = await AuditLog.findOrFail(id)
    await auditLog.delete()
  }

  async log(actor: User | null, payload: AuditPayload) {
    const ctx = payload.ctx

    await AuditLog.create({
      event: payload.event,
      auditableType: payload.auditableType,
      auditableId: payload.auditableId?.toString() ?? null,
      actorId: actor?.id ?? null,
      actorType: actor ? actor.userType : null,
      oldValues: payload.oldValues ?? null,
      newValues: payload.newValues ?? null,
      ipAddress: ctx?.request.ip() ?? null,
      userAgent: ctx?.request.header('user-agent') ?? null,
    })
  }
}
