import type { Role } from '../role/role.dto.js'

export type TemporaryRoleAssignmentStatus = 'active' | 'expired' | 'revoked'

export interface TemporaryRoleAssignment {
  id: string
  userId: string
  roleId: number
  baselineRoleId: number
  assignedBy: string
  startsAt: string
  expiresAt: string
  reason: string | null
  revokedAt: string | null
  revokedBy: string | null
  revocationReason: string | null
  status: TemporaryRoleAssignmentStatus
  role?: Role
  assigner?: { id: string; firstName: string; lastName: string }
}
