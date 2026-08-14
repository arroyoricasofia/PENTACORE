export interface UserWarehouseScope {
  userId: string
  warehouseId: string
  role?: string | null
  expiresAt?: string | null
  revokedAt?: string | null
  assignedBy?: string | null
  revokedBy?: string | null
  createdAt?: string | null
  updatedAt?: string | null
}
