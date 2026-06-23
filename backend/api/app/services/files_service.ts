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
  /**
   * Upload a multipart file from an HTTP request, move it to disk,
   * and persist a File record. Works for images, attachments, receipts.
   */
  async uploadMultipart(
    file: MultipartFile,
    options: {
      resourceType: FileResourceType
      resourceId: string | null // null = pre-upload (e.g. refund request images)
      fileType: FileType
      uploadedBy?: string // user UUID
      folder?: string // disk sub-folder, e.g. 'products'
      sortOrder?: number
      isDefault?: boolean
    }
  ): Promise<File> {
    const disk = env.get('DRIVE_DISK', 'fs')
    const folder = options.folder || options.resourceType.replace(/_/g, '-')
    const extension = file.extname || 'bin'
    const uniqueName = `${randomUUID()}.${extension}`
    const key = `${folder}/${uniqueName}`

    let checksum: string | null = null
    const size = file.size
    const mimeType = file.headers['content-type'] || null

    if (file.tmpPath) {
      try {
        const fileBuffer = await fs.promises.readFile(file.tmpPath)
        checksum = createHash('sha256').update(fileBuffer).digest('hex')
      } catch (err) {
        logger.error('Failed to compute checksum for tmp file: %O', err)
      }
    }

    // Move to disk
    await file.moveToDisk(key, disk)

    const url = await drive.use(disk).getUrl(key)

    return await File.create({
      resourceType: options.resourceType,
      resourceId: options.resourceId,
      fileType: options.fileType,
      url,
      disk,
      key,
      originalFilename: file.clientName,
      size,
      checksum,
      mimeType,
      uploadedBy: options.uploadedBy,
      sortOrder: options.sortOrder,
      isDefault: options.isDefault,
    })
  }

  /**
   * Persist an in-memory buffer (auto-generated PDF) to disk and
   * create a File record. Used by all three PDF services.
   */
  async uploadBuffer(
    buffer: Buffer,
    filename: string, // e.g. 'releases/pdfs/REL-06-2026-001_<ts>.pdf'
    options: {
      resourceType: FileResourceType
      resourceId: string
      fileType: FileType
      mimeType?: string // defaults to 'application/pdf'
    }
  ): Promise<File> {
    const disk = env.get('DRIVE_DISK', 'fs')
    await drive.use(disk).put(filename, buffer)

    const checksum = createHash('sha256').update(buffer).digest('hex')
    const url = await drive.use(disk).getUrl(filename)
    const size = buffer.length
    const mimeType = options.mimeType || 'application/pdf'

    return await File.create({
      resourceType: options.resourceType,
      resourceId: options.resourceId,
      fileType: options.fileType,
      url,
      disk,
      key: filename,
      originalFilename: filename.split('/').pop(),
      size,
      checksum,
      mimeType,
    })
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
    return await File.query()
      .where('resourceType', resourceType)
      .where('resourceId', resourceId)
      .where('fileType', fileType)
      .first()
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
    return await query.orderBy('sortOrder', 'asc')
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
      try {
        await drive.use(file.disk as any).delete(file.key)
      } catch (err) {
        logger.error(`Failed to delete backing file from disk ${file.disk} at ${file.key}: %O`, err)
      }
    }

    await file.delete()
  }
}
