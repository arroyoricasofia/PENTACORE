import { FileResourceType } from '../../enums/file_resource_type.js'
import { FileType } from '../../enums/file_type.js'

export interface FileDto {
    id: string
    resourceType: FileResourceType
    resourceId: string | null
    fileType: FileType
    url: string
    /** @computed alias for url — serialized by the backend File model */
    imageUrl: string
    /** @computed alias for sortOrder — serialized by the backend File model */
    order: number
    disk: string | null
    key: string | null
    originalFilename: string | null
    size: number | null
    checksum: string | null
    mimeType: string | null
    uploadedBy: string | null
    sortOrder: number | null
    isDefault: boolean | null
    createdAt: string | null
    updatedAt: string | null
}
