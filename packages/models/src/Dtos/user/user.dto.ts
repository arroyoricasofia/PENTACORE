import { UserType } from '../../enums/user_type.js'
import type { Role } from '../role/role.dto.js'
import type { CustomerProfile } from '../customer-profile/customer-profile.dto.js'
import type { CustomerSocial } from '../customer-social/customer-social.dto.js'
import { WarehouseScope } from '../../enums/warehouse_scope.js'

export interface AccessContext {
    roles: string[]
    highestRank: number
    permissions: string[]
    warehouseIds: string[]
    warehouses?: { id: string; name: string }[]
}

export interface User {
    id: string
    email: string
    isEmailVerified: boolean
    emailVerifiedAt: string | null
    userType: UserType
    firstName: string | null
    lastName: string | null
    name: string | null
    normalizedUsername: string
    contactNo: string | null
    warehouseScope: WarehouseScope | null
    isActive: boolean
    isTwoFactorEnabled: boolean
    lastLoginAt: string | null
    createdAt: string | null
    updatedAt: string | null
    roles: Role[] | null
    warehouseAccess?: string[]
    customerProfile: CustomerProfile | null
    customerSocials: CustomerSocial[] | null
    ordersCount?: number | null
    accessContext?: AccessContext | null
}
