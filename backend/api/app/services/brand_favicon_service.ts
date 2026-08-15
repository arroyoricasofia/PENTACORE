import { inject } from '@adonisjs/core'
import { type MultipartFile } from '@adonisjs/core/bodyparser'
import logger from '@adonisjs/core/services/logger'
import fs from 'node:fs'
import sharp from 'sharp'
import { FilesService } from '#services/files_service'
import BrandSetting from '#models/brand_setting'
import User from '#models/user'
import File from '#models/file'
import { FileResourceType, FileType } from '@pentacore/models'
import {
  FaviconUploadTarget,
  GeneratedFaviconSet,
  GeneratedFaviconVariant,
} from '@pentacore/validators'

interface PngIconSpec {
  key: keyof Omit<GeneratedFaviconSet, 'url' | 'fileId' | 'ico' | 'generatedAt'>
  size: number
  filename: string
}

const PNG_SPECS: PngIconSpec[] = [
  { key: 'png16', size: 16, filename: 'favicon-16x16.png' },
  { key: 'png32', size: 32, filename: 'favicon-32x32.png' },
  { key: 'png48', size: 48, filename: 'favicon-48x48.png' },
  { key: 'mstile150', size: 150, filename: 'mstile-150x150.png' },
  { key: 'appleTouchIcon', size: 180, filename: 'apple-touch-icon.png' },
  { key: 'androidChrome192', size: 192, filename: 'android-chrome-192x192.png' },
  { key: 'androidChrome512', size: 512, filename: 'android-chrome-512x512.png' },
]

@inject()
export class BrandFaviconService {
  constructor(protected filesService: FilesService) {}

  /**
   * Generates a complete suite of multi-size, platform-specific favicons from a single uploaded image,
   * uploads them to disk, cleans up obsolete files, and updates the brand settings.
   */
  async generateAndSaveFavicons(
    file: MultipartFile,
    target: FaviconUploadTarget,
    user?: User
  ): Promise<GeneratedFaviconSet> {
    if (!file.tmpPath) {
      throw new Error('Upload file temporary path is missing')
    }

    const sourceBuffer = await fs.promises.readFile(file.tmpPath)
    return await this.generateFromBuffer(sourceBuffer, target, user)
  }

  /**
   * Core generator processing a raw image buffer.
   */
  async generateFromBuffer(
    sourceBuffer: Buffer,
    target: FaviconUploadTarget,
    user?: User,
    persist: boolean = true
  ): Promise<GeneratedFaviconSet> {
    logger.info('Starting automated favicon generation for target: %s', target)

    // 1. Generate all PNG variant buffers concurrently
    const pngBuffers = await Promise.all(
      PNG_SPECS.map(async (spec) => {
        const buffer = await sharp(sourceBuffer)
          .resize(spec.size, spec.size, {
            fit: 'contain',
            background: { r: 0, g: 0, b: 0, alpha: 0 },
          })
          .png({ compressionLevel: 9 })
          .toBuffer()

        return {
          key: spec.key,
          size: spec.size,
          filename: spec.filename,
          buffer,
        }
      })
    )

    // 2. Generate multi-resolution .ico containing 16x16, 32x32, and 48x48
    const ico16 = pngBuffers.find((p) => p.size === 16)!.buffer
    const ico32 = pngBuffers.find((p) => p.size === 32)!.buffer
    const ico48 = pngBuffers.find((p) => p.size === 48)!.buffer

    const icoBuffer = this.buildIcoBuffer([
      { size: 16, buffer: ico16 },
      { size: 32, buffer: ico32 },
      { size: 48, buffer: ico48 },
    ])

    // 3. Upload all generated variants to disk under brand-assets/favicons/{target}/
    // We use clean, deterministic filenames so subsequent generations overwrite previous ones
    // instead of accumulating orphaned files with unique timestamps/IDs.
    const folder = `brand-assets/favicons/${target}`
    const cacheBuster = Date.now()

    const uploadedVariants: Partial<Record<keyof GeneratedFaviconSet, GeneratedFaviconVariant>> = {}

    // Upload PNG variants
    for (const item of pngBuffers) {
      const canonicalFileName = `${folder}/${item.filename}`
      const uploadedFile = await this.filesService.uploadBuffer(item.buffer, canonicalFileName, {
        resourceType: FileResourceType.BRAND_ASSET,
        resourceId: `favicon_${target}_${item.size}`,
        fileType: FileType.IMAGE,
        mimeType: 'image/png',
      })

      const rawUrl = uploadedFile.url || `/uploads/${canonicalFileName}`
      const urlWithCacheBuster = `${rawUrl}?v=${cacheBuster}`

      uploadedVariants[item.key] = {
        fileId: uploadedFile.id,
        url: urlWithCacheBuster,
      }
    }

    // Upload .ico variant
    const canonicalIcoFileName = `${folder}/favicon.ico`
    const uploadedIcoFile = await this.filesService.uploadBuffer(icoBuffer, canonicalIcoFileName, {
      resourceType: FileResourceType.BRAND_ASSET,
      resourceId: `favicon_${target}_ico`,
      fileType: FileType.IMAGE,
      mimeType: 'image/x-icon',
    })

    const rawIcoUrl = uploadedIcoFile.url || `/uploads/${canonicalIcoFileName}`
    const icoUrlWithCacheBuster = `${rawIcoUrl}?v=${cacheBuster}`

    uploadedVariants.ico = {
      fileId: uploadedIcoFile.id,
      url: icoUrlWithCacheBuster,
    }

    // 4. Primary fallback URL is the 32x32 PNG for maximum modern browser fidelity
    const primaryPng32 = uploadedVariants.png32!
    const faviconSet: GeneratedFaviconSet = {
      url: primaryPng32?.url || `/uploads/${folder}/favicon-32x32.png?v=${cacheBuster}`,
      fileId: primaryPng32?.fileId,
      ico: uploadedVariants.ico,
      png16: uploadedVariants.png16,
      png32: uploadedVariants.png32,
      png48: uploadedVariants.png48,
      appleTouchIcon: uploadedVariants.appleTouchIcon,
      androidChrome192: uploadedVariants.androidChrome192,
      androidChrome512: uploadedVariants.androidChrome512,
      mstile150: uploadedVariants.mstile150,
      generatedAt: new Date().toISOString(),
    }

    // 5. Persist to BrandSetting and clean up old obsolete file records if any
    if (persist) {
      try {
        await this.cleanupPreviousFaviconFiles(target, uploadedVariants)

        if (target === 'store') {
          await BrandSetting.updateOrCreate(
            { key: 'store_favicon' },
            { value: faviconSet, updatedBy: user?.id ?? null }
          )
          // Also maintain universal fallback 'favicon' key for store
          await BrandSetting.updateOrCreate(
            { key: 'favicon' },
            { value: faviconSet, updatedBy: user?.id ?? null }
          )
        } else {
          await BrandSetting.updateOrCreate(
            { key: 'portal_favicon' },
            { value: faviconSet, updatedBy: user?.id ?? null }
          )
        }
      } catch (err) {
        logger.debug('Database persistence skipped or failed: %O', err)
      }
    }

    logger.info('Favicon suite successfully generated for target: %s', target)
    return faviconSet
  }

  /**
   * Cleans up legacy/obsolete favicon file records from database for the given target,
   * preserving currently generated file IDs.
   */
  private async cleanupPreviousFaviconFiles(
    target: FaviconUploadTarget,
    currentVariants?: Partial<Record<keyof GeneratedFaviconSet, GeneratedFaviconVariant>>
  ): Promise<void> {
    const keysToCheck = target === 'store' ? ['store_favicon', 'favicon'] : ['portal_favicon']

    const currentFileIds = new Set<string>()
    if (currentVariants) {
      for (const variant of Object.values(currentVariants)) {
        if (variant?.fileId) {
          currentFileIds.add(variant.fileId)
        }
      }
    }

    const fileIdsToDelete = new Set<string>()

    for (const key of keysToCheck) {
      const existingSetting = await BrandSetting.findBy('key', key)
      if (existingSetting && existingSetting.value) {
        const val = existingSetting.value
        if (typeof val === 'object') {
          this.extractFileIds(val, fileIdsToDelete)
        }
      }
    }

    // Delete old database File records without deleting the shared canonical file on disk
    for (const fileId of fileIdsToDelete) {
      if (!currentFileIds.has(fileId)) {
        try {
          await File.query().where('id', fileId).delete()
        } catch (err) {
          logger.debug('Previous favicon file record %s cleanup error: %O', fileId, err)
        }
      }
    }
  }

  private extractFileIds(obj: any, collector: Set<string>): void {
    if (!obj || typeof obj !== 'object') return
    if (obj.fileId && typeof obj.fileId === 'string') {
      collector.add(obj.fileId)
    }
    for (const child of Object.values(obj)) {
      if (child && typeof child === 'object') {
        this.extractFileIds(child, collector)
      }
    }
  }

  /**
   * Assembles a standard multi-resolution ICO binary container from PNG image buffers.
   * Format:
   *  - 6 bytes ICONDIR header
   *  - 16 bytes ICONDIRENTRY per image
   *  - Appended PNG image payloads
   */
  private buildIcoBuffer(images: { size: number; buffer: Buffer }[]): Buffer {
    const count = images.length
    const headerSize = 6
    const dirEntrySize = 16
    const totalDirSize = headerSize + count * dirEntrySize

    const header = Buffer.alloc(headerSize)
    header.writeUInt16LE(0, 0) // Reserved (always 0)
    header.writeUInt16LE(1, 2) // Type (1 = ICO)
    header.writeUInt16LE(count, 4) // Number of images

    const dirEntries: Buffer[] = []
    let currentOffset = totalDirSize

    for (const img of images) {
      const entry = Buffer.alloc(dirEntrySize)
      const dimension = img.size >= 256 ? 0 : img.size

      entry.writeUInt8(dimension, 0) // Width (0 for 256)
      entry.writeUInt8(dimension, 1) // Height (0 for 256)
      entry.writeUInt8(0, 2) // Color palette count (0 if >= 8bpp)
      entry.writeUInt8(0, 3) // Reserved (0)
      entry.writeUInt16LE(1, 4) // Color planes (1)
      entry.writeUInt16LE(32, 6) // Bits per pixel (32)
      entry.writeUInt32LE(img.buffer.length, 8) // Size of image data
      entry.writeUInt32LE(currentOffset, 12) // Offset of image data

      dirEntries.push(entry)
      currentOffset += img.buffer.length
    }

    return Buffer.concat([header, ...dirEntries, ...images.map((img) => img.buffer)])
  }
}
