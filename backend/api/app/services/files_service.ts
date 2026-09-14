import { type MultipartFile } from '@adonisjs/core/bodyparser'
import drive from '@adonisjs/drive/services/main'
import logger from '@adonisjs/core/services/logger'
import env from '#start/env'
import File from '#models/file'
import { FileResourceType, FileType } from '@pentacore/models'
import { inject } from '@adonisjs/core'
import { createHash, randomUUID } from 'node:crypto'
import fs from 'node:fs'

@inject()
export class FilesService {
  public static readonly ALLOWED_IMAGE_EXTS = ['jpg', 'jpeg', 'png', 'webp'] as const
  public static readonly ALLOWED_IMAGE_MIME_TYPES = [
    'image/jpeg',
    'image/png',
    'image/webp',
  ] as const

  /**
   * Infer MIME type from file extension if not provided in HTTP headers.
   */
  inferMimeType(ext: string): string {
    switch (ext.toLowerCase()) {
      case 'jpg':
      case 'jpeg':
        return 'image/jpeg'
      case 'png':
        return 'image/png'
      case 'webp':
        return 'image/webp'
      case 'gif':
        return 'image/gif'
      case 'svg':
        return 'image/svg+xml'
      case 'pdf':
        return 'application/pdf'
      case 'mp4':
        return 'video/mp4'
      case 'webm':
        return 'video/webm'
      case 'mov':
        return 'video/quicktime'
      default:
        return 'application/octet-stream'
    }
  }

  /**
   * Upload a multipart file from an HTTP request, move it to disk,
   * and persist a File record. Works for images, attachments, receipts.
   */
  async uploadMultipart(
    file: MultipartFile,
    options: {
      resourceType: FileResourceType
      resourceId: string | null // null = pre-upload (e.g. refund request images)
      fileType?: FileType
      uploadedBy?: string // user UUID
      folder?: string // disk sub-folder, e.g. 'products'
      sortOrder?: number
      isDefault?: boolean
    }
  ): Promise<File> {
    const ext = file.extname?.toLowerCase() || ''
    const fileType =
      options.fileType ||
      (['mp4', 'mov', 'webm'].includes(ext)
        ? FileType.VIDEO
        : ext === 'pdf'
          ? FileType.PDF
          : FileType.IMAGE)

    if (fileType === FileType.VIDEO) {
      this.validateVideo(file)
    }

    const disk = env.get('DRIVE_DISK', 'fs')
    const folder = options.folder || this.getFolder(options.resourceType, fileType)
    const extension = file.extname || 'bin'
    const uniqueName = `${randomUUID()}.${extension}`
    const pathOnDisk = `${folder}/${uniqueName}`

    let checksum: string | null = null
    const size = file.size
    let mimeType = file.headers['content-type'] || null
    if (!mimeType || mimeType === 'application/octet-stream') {
      mimeType = this.inferMimeType(ext)
    }

    if (file.tmpPath) {
      try {
        const fileBuffer = await fs.promises.readFile(file.tmpPath)
        checksum = createHash('sha256').update(fileBuffer).digest('hex')
      } catch (err) {
        logger.error('Failed to compute checksum for tmp file: %O', err)
      }
    }

    // Determine visibility: product images and message attachments are public; everything else private.
    const visibility = this.isPublicResource(options.resourceType) ? 'public' : 'private'

    // Move to disk using correct AdonisJS 6 signature: moveToDisk(location, options)
    await file.moveToDisk(pathOnDisk, { disk, visibility })

    const url =
      disk === 'fs' || visibility === 'public' ? await this.resolvePublicUrl(disk, pathOnDisk) : ''

    const fileRecord = await File.create({
      resourceType: options.resourceType,
      resourceId: options.resourceId,
      fileType,
      url,
      disk,
      key: pathOnDisk, // Save full relative path on disk for accurate cleanup and presigning
      visibility,
      originalFilename: file.clientName,
      size,
      checksum,
      mimeType,
      uploadedBy: options.uploadedBy,
      sortOrder: options.sortOrder,
      isDefault: options.isDefault,
    })

    if (!fileRecord.url) {
      fileRecord.url = await this.getUrl(fileRecord)
    }

    return fileRecord
  }

  private validateVideo(file: MultipartFile): void {
    const ext = file.extname?.toLowerCase()
    if (!ext || !['mp4', 'mov', 'webm'].includes(ext)) {
      throw new Error('Unsupported video format')
    }
    if (file.size > 25 * 1024 * 1024) {
      throw new Error('Video must be under 25MB')
    }
  }

  async uploadBuffer(
    buffer: Buffer,
    fileName: string, // e.g. 'releases/pdfs/REL-06-2026-001_<ts>.pdf' (or just filename)
    options: {
      resourceType: FileResourceType
      resourceId: string
      fileType: FileType
      mimeType?: string // defaults to 'application/pdf'
    }
  ): Promise<File> {
    const disk = env.get('DRIVE_DISK', 'fs')

    // If fileName contains slashes, extract the folder and the actual filename.
    let folder = this.getFolder(options.resourceType, options.fileType)
    let actualFilename = fileName
    if (fileName.includes('/')) {
      const parts = fileName.split('/')
      actualFilename = parts.pop()!
      folder = parts.join('/')
    }
    const pathOnDisk = `${folder}/${actualFilename}`

    // Determine visibility: buffers are always private (PDFs, etc.)
    const visibility = this.isPublicResource(options.resourceType) ? 'public' : 'private'
    await drive.use(disk).put(pathOnDisk, buffer, { visibility })

    const checksum = createHash('sha256').update(buffer).digest('hex')
    // Store URL: always for local fs disk, and only for public files on cloud disks.
    const url =
      disk === 'fs' || visibility === 'public' ? await this.resolvePublicUrl(disk, pathOnDisk) : ''
    const size = buffer.length
    const mimeType = options.mimeType || 'application/pdf'

    const fileRecord = await File.create({
      resourceType: options.resourceType,
      resourceId: options.resourceId,
      fileType: options.fileType,
      url,
      disk,
      key: pathOnDisk, // Save full relative path on disk for accurate cleanup and presigning
      originalFilename: actualFilename,
      visibility,
      size,
      checksum,
      mimeType,
    })

    if (!fileRecord.url) {
      fileRecord.url = await this.getUrl(fileRecord)
    }

    return fileRecord
  }

  private async resolvePublicUrl(disk: string, pathOnDisk: string): Promise<string> {
    try {
      return await drive.use(disk as any).getUrl(pathOnDisk)
    } catch {
      if (disk === 'fs') {
        return `/uploads/${pathOnDisk}`
      }
      const endpoint = env.get('SPACES_ENDPOINT')
      const bucket = env.get('SPACES_BUCKET')
      if (endpoint && bucket) {
        const cleanEndpoint = endpoint.replace(/^https?:\/\//, '')
        return `https://${bucket}.${cleanEndpoint}/${pathOnDisk}`
      }
      return `/uploads/${pathOnDisk}`
    }
  }

  /**
   * Get the folder name for a resource and file type.
   */
  getFolder(resourceType: FileResourceType, fileType: FileType): string {
    switch (resourceType) {
      case FileResourceType.PRODUCT:
        return 'products'
      case FileResourceType.MESSAGE:
        return 'attachments'
      case FileResourceType.RELEASE_FORM:
        return fileType === FileType.PDF ? 'releases/pdfs' : 'release-forms'
      case FileResourceType.DELIVERY_RECEIPT:
        return 'releases/delivery-receipts'
      case FileResourceType.CUSTOMER_ORDER:
        return fileType === FileType.PDF ? 'quotations/pdfs' : 'payment-proofs'
      case FileResourceType.PURCHASE_REQUISITION:
        return 'purchase-requisitions/pdfs'
      case FileResourceType.REFUND_REQUEST:
        return 'refund-requests'
      case FileResourceType.INVENTORY_ORDER:
        return 'inventory-orders'
      case FileResourceType.ADJUSTMENT:
        return 'adjustments'
      case FileResourceType.BRAND_ASSET:
        return 'brand-assets'
      case FileResourceType.DISCREPANCY_REPORT:
        return 'discrepancy-reports'
      case FileResourceType.PAYMENT_APPROVAL:
        return 'payment-approvals'
      default:
        return String(resourceType).replace(/_/g, '-')
    }
  }

  /**
   * Returns true for resource types whose files are always publicly accessible.
   * Product images, message attachments, and brand assets are public; all other types (PDFs,
   * payment proofs, release forms, etc.) are private.
   */
  private isPublicResource(resourceType: FileResourceType): boolean {
    return (
      resourceType === FileResourceType.PRODUCT ||
      resourceType === FileResourceType.BRAND_ASSET ||
      resourceType === FileResourceType.MESSAGE
    )
  }

  async getUrl(file: File): Promise<string> {
    const disk = file.disk || env.get('DRIVE_DISK', 'fs')

    // 1. Local disk (fs)
    if (disk === 'fs') {
      if (file.url && !file.url.includes('X-Amz-Signature') && !file.url.startsWith('http')) {
        return file.url
      }
      const pathOnDisk = file.getPathOnDisk()?.replace(/^\/+/, '')
      return pathOnDisk ? `/uploads/${pathOnDisk}` : file.url || ''
    }

    // 2. Spaces/S3 public file with stored permanent URL (not an expiring presigned URL)
    if (
      this.isPublicResource(file.resourceType) &&
      file.visibility === 'public' &&
      file.url &&
      !file.url.includes('X-Amz-Signature')
    ) {
      return file.url
    }

    // 3. Public resource — resolve public URL if missing or if it was an expired presigned URL
    if (this.isPublicResource(file.resourceType) && file.visibility !== 'private') {
      const pathOnDisk = file.getPathOnDisk()?.replace(/^\/+/, '')
      if (pathOnDisk) {
        return await this.resolvePublicUrl(disk, pathOnDisk)
      }
    }

    // 4. Private Spaces file or fallback — generate presigned URL
    const rawPath = file.getPathOnDisk()
    const pathOnDisk = rawPath ? rawPath.replace(/^\/+/, '') : ''
    if (!pathOnDisk) {
      if (file.url) {
        return await this.getPresignedUrlFromPathOrUrl(file.url)
      }
      return ''
    }
    try {
      return await drive.use(disk as any).getSignedUrl(pathOnDisk, { expiresIn: '1d' })
    } catch (err) {
      logger.error('Failed to generate signed URL for file %s: %O', file.id, err)
      return file.url || ''
    }
  }

  /**
   * Generates a fresh presigned URL from a stored URL, presigned URL, or relative path on disk.
   * If running locally ('fs'), returns a local static URL.
   * If running on Spaces, extracts the object key (stripping query parameters and bucket prefixes)
   * and generates a fresh presigned URL valid for 24 hours.
   */
  async getPresignedUrlFromPathOrUrl(urlOrPath: string): Promise<string> {
    if (!urlOrPath) return ''

    const disk = env.get('DRIVE_DISK', 'fs')

    // Local disk (fs)
    if (disk === 'fs') {
      if (urlOrPath.startsWith('http://') || urlOrPath.startsWith('https://')) {
        return urlOrPath
      }
      if (urlOrPath.startsWith('/uploads/')) {
        return urlOrPath
      }
      return `/uploads/${urlOrPath.replace(/^\/+/, '')}`
    }

    // Cloud disk (spaces / s3)
    let pathOnDisk = urlOrPath
    if (urlOrPath.startsWith('http://') || urlOrPath.startsWith('https://')) {
      try {
        const parsed = new URL(urlOrPath)
        let pathname = parsed.pathname.replace(/^\/+/, '')
        const bucket = env.get('SPACES_BUCKET', '')
        if (bucket && pathname.startsWith(`${bucket}/`)) {
          pathname = pathname.substring(bucket.length + 1)
        }
        pathOnDisk = pathname
      } catch {
        pathOnDisk = urlOrPath.split('?')[0].replace(/^\/+/, '')
      }
    } else {
      pathOnDisk = urlOrPath.split('?')[0].replace(/^\/+/, '')
    }

    if (!pathOnDisk) return urlOrPath

    if (pathOnDisk.startsWith('uploads/')) {
      pathOnDisk = pathOnDisk.substring(8)
    }

    try {
      return await drive.use(disk as any).getSignedUrl(pathOnDisk, { expiresIn: '1d' })
    } catch (err) {
      logger.error('Failed to generate presigned URL for path %s: %O', pathOnDisk, err)
      return urlOrPath
    }
  }

  /**
   * Retrieve the File record for a resource (PDF cache lookup).
   * Returns null if not found — caller decides whether to regenerate.
   */

  async findForResource(
    resourceType: FileResourceType,
    resourceId: string,
    fileType: FileType
  ): Promise<File | null> {
    const file = await File.query()
      .where('resourceType', resourceType)
      .where('resourceId', resourceId)
      .where('fileType', fileType)
      .orderBy('created_at', 'desc')
      .first()

    if (!file) {
      return null
    }

    if (file.disk === 'fs' || file.visibility === 'public') {
      return file
    }

    const signedUrl = await this.getUrl(file)

    return file.merge({ url: signedUrl })
  }

  /**
   * Get all File records for a resource, ordered by sort_order.
   */
  async listForResource(
    resourceType: FileResourceType,
    resourceId: string,
    fileType?: FileType
  ): Promise<File[]> {
    const query = File.query().where('resourceType', resourceType).where('resourceId', resourceId)
    if (fileType) {
      query.where('fileType', fileType)
    }
    const files = await query.orderBy('sortOrder', 'asc')
    return Promise.all(
      files.map(async (file) => {
        if (!file.url || file.visibility === 'private') {
          const url = await this.getUrl(file)
          return file.merge({ url })
        }
        return file
      })
    )
  }

  /**
   * Patch resource_id on pre-uploaded files (refund request image pattern).
   * Guards by uploadedBy to prevent cross-user claims.
   */
  async associateFiles(fileIds: string[], resourceId: string, uploadedBy: string): Promise<void> {
    if (!fileIds || fileIds.length === 0) return
    await File.query()
      .whereIn('id', fileIds)
      .where('uploadedBy', uploadedBy)
      .whereNull('resourceId')
      .update({ resourceId })
  }

  /**
   * Delete a File record and remove the backing file from disk.
   */
  async deleteFile(fileId: string): Promise<void> {
    const file = await File.query().where('id', fileId).firstOrFail()

    if (file.key && file.disk) {
      const pathOnDisk = file.getPathOnDisk()
      try {
        await drive.use(file.disk as any).delete(pathOnDisk)
      } catch (err) {
        logger.error(
          `Failed to delete backing file from disk ${file.disk} at ${pathOnDisk}: %O`,
          err
        )
      }
    }

    await file.delete()
  }
}
