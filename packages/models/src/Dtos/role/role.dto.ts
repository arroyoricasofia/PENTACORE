import type { Permission } from '../permission/permission.dto.js'

export interface Role {
    id: number
    roleName: string
    slug: string
    rank?: number
    createdAt: string | null
    permissions: Permission[] | null
}
