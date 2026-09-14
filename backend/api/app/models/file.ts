import { BaseModel, column, belongsTo, beforeCreate, computed } from '@adonisjs/lucid/orm'
import { DateTime } from 'luxon'
import type { BelongsTo } from '@adonisjs/lucid/types/relations'
import User from '#models/user'
import { FileResourceType, FileType } from '@pentacore/models'
import { randomUUID } from 'node:crypto'

export default class File extends BaseModel {
  static selfAssignPrimaryKey = true

  @column({ isPrimary: true })
  declare id: string

  @column()
  declare resourceType: FileResourceType

  @column({
    consume: (value) => {
      if (value === null || value === undefined) return null
      const num = Number(value)
      return !Number.isNaN(num) && String(num) === value ? num : value
    },
  })
  declare resourceId: string | number | null

  @column()
  declare fileType: FileType

  @column()
  declare url: string | null

  @column()
  declare disk: string | null

  @column()
  declare key: string | null

  @column()
  declare originalFilename: string | null

  @column()
  declare size: number | null

  @column()
  declare checksum: string | null

  @column()
  declare mimeType: string | null

  @column()
  declare uploadedBy: string | null

  @column()
  declare visibility: 'public' | 'private'

  @column()
  declare sortOrder: number | null

  @column()
  declare isDefault: boolean | null

  @column.dateTime({ autoCreate: true })
  declare createdAt: DateTime

  @column.dateTime({ autoCreate: true, autoUpdate: true })
  declare updatedAt: DateTime

  @beforeCreate()
  static assignUuid(file: File) {
    if (!file.id) {
      file.id = randomUUID()
    }
  }

  @belongsTo(() => User, {
    foreignKey: 'uploadedBy',
  })
  declare uploader: BelongsTo<typeof User>

  @computed()
  get order(): number {
    return this.sortOrder ?? 0
  }

  @computed()
  get productId(): number | null {
    return this.resourceType === 'product' && this.resourceId ? Number(this.resourceId) : null
  }

  getPathOnDisk(): string {
    if (!this.key) return ''
    const cleanKey = this.key.replace(/^\/+/, '')
    if (cleanKey.includes('/')) {
      return cleanKey
    }

    let folder = this.resourceType.replace(/_/g, '-')
    switch (this.resourceType) {
      case 'brand_asset':
        folder = 'brand-assets'
        break
      case 'product':
        folder = 'products'
        break
      case 'message':
        folder = 'attachments'
        break
      case 'release_form':
        folder = this.fileType === 'pdf' ? 'releases/pdfs' : 'release-forms'
        break
      case 'delivery_receipt':
        folder = 'releases/delivery-receipts'
        break
      case 'customer_order':
        folder = this.fileType === 'pdf' ? 'quotations/pdfs' : 'payment-proofs'
        break
      case 'purchase_requisition':
        folder = 'purchase-requisitions/pdfs'
        break
      case 'refund_request':
        folder = 'refund-requests'
        break
      case 'inventory_order':
        folder = 'inventory-orders'
        break
      case 'adjustment':
        folder = 'adjustments'
        break
      case 'discrepancy_report':
        folder = 'discrepancy-reports'
        break
      case 'payment_approval':
        folder = 'payment-approvals'
        break
    }
    return `${folder}/${cleanKey}`
  }
}
