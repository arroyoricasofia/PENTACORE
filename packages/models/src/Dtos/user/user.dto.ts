import { UserType } from '../../enums/user_type.js'
import type { Role } from '../role/role.dto.js'
import type { CustomerProfile } from '../customer-profile/customer-profile.dto.js'
import type { CustomerSocial } from '../customer-social/customer-social.dto.js'
import type { CustomerProductDiscount } from '../customer-product-discount/customer-product-discount.dto.js'
import { WarehouseScope } from '../../enums/warehouse_scope.js'
import type { CustomerActivityReason } from '../../enums/customer_activity_reason.js'
import type { TemporaryRoleAssignment } from './temporary-role-assignment.dto.js'
import type { UserWarehouseScope } from './user-warehouse-scope.dto.js'

export interface AccessContext {
    roles: string[]
    highestRank: number
    permissions: string[]
    warehouseIds: string[]
    warehouses?: { id: string; name: string; isDefault?: boolean }[]
    temporaryRoles?: TemporaryRoleAssignment[]
    nextAccessChangeAt?: string | null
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
    lastLoginIp?: string | null
    createdAt: string | null
    updatedAt: string | null
    roles: Role[] | null
    warehouseAccess?: string[]
    warehouseScopes?: UserWarehouseScope[] | null
    customerProfile: CustomerProfile | null
    customerSocials: CustomerSocial[] | null
    customerProductDiscounts?: CustomerProductDiscount[] | null
    ordersCount?: number | null
    lastOrderAt?: string | null
    pendingDiscountsCount?: number | null
    isInactive?: boolean
    inactivityReason?: CustomerActivityReason | null
    temporaryRoleAssignments?: TemporaryRoleAssignment[]
    accessContext?: AccessContext | null
}
