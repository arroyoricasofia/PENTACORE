import {UserType} from "../../enums/user_type.js";

export interface AuditLog {
    id: number
    event: string
    auditableType: string
    auditableId: number | null
    actorId: string | null
    actorType: UserType | null
    oldValues: Record<string, unknown> | null
    newValues: Record<string, unknown> | null
    ipAddress: string | null
    userAgent: string | null
    createdAt: string | null
    updatedAt: string | null
}