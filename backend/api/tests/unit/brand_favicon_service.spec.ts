import { test } from '@japa/runner'
import sharp from 'sharp'
import { BrandFaviconService } from '#services/brand_favicon_service'
import { type FilesService } from '#services/files_service'

test.group('BrandFaviconService', (group) => {
  let faviconService: BrandFaviconService
  let uploadedFiles: Array<{ buffer: Buffer; fileName: string; options: any }> = []

  group.setup(() => {
    const mockFilesService = {
      uploadBuffer: async (buffer: Buffer, fileName: string, options: any) => {
        uploadedFiles.push({ buffer, fileName, options })
        return {
          id: `file_${uploadedFiles.length}`,
          url: `/uploads/${fileName}`,
        }
      },
      deleteFile: async () => {},
    } as unknown as FilesService

    faviconService = new BrandFaviconService(mockFilesService)
  })

  group.each.setup(() => {
    uploadedFiles = []
  })

  test('generates full multi-size platform favicon suite from master image buffer', async ({
    assert,
  }) => {
    // Create a 256x256 test SVG/PNG buffer
    const sourceBuffer = await sharp({
      create: {
        width: 256,
        height: 256,
        channels: 4,
        background: { r: 13, g: 71, b: 161, alpha: 1 },
      },
    })
      .png()
      .toBuffer()

    const result = await faviconService.generateFromBuffer(sourceBuffer, 'store', undefined, false)

    // 1. Check all variants present
    assert.isDefined(result.url)
    assert.isTrue(result.url.includes('?v='))
    assert.isDefined(result.ico)
    assert.isTrue(result.ico!.url.includes('?v='))
    assert.isDefined(result.png16)
    assert.isDefined(result.png32)
    assert.isDefined(result.png48)
    assert.isDefined(result.appleTouchIcon)
    assert.isDefined(result.androidChrome192)
    assert.isDefined(result.androidChrome512)
    assert.isDefined(result.mstile150)

    // 2. Check total uploaded files: 7 PNGs + 1 ICO = 8 files
    assert.lengthOf(uploadedFiles, 8)
    // Check that filenames are canonical and deterministic without timestamps in the name
    assert.isTrue(
      uploadedFiles.some((f) => f.fileName === 'brand-assets/favicons/store/favicon-32x32.png')
    )
    assert.isTrue(
      uploadedFiles.some((f) => f.fileName === 'brand-assets/favicons/store/favicon.ico')
    )

    // 3. Verify .ico file structure:
    const icoUpload = uploadedFiles.find((f) => f.fileName.endsWith('.ico'))
    assert.isDefined(icoUpload)
    const icoBuf = icoUpload!.buffer
    assert.isTrue(icoBuf.length > 6 + 16 * 3)

    // Header: reserved=0, type=1 (ICO), count=3
    assert.equal(icoBuf.readUInt16LE(0), 0)
    assert.equal(icoBuf.readUInt16LE(2), 1)
    assert.equal(icoBuf.readUInt16LE(4), 3)

    // First entry: 16x16
    assert.equal(icoBuf.readUInt8(6), 16)
    assert.equal(icoBuf.readUInt8(7), 16)

    // Second entry: 32x32
    assert.equal(icoBuf.readUInt8(22), 32)
    assert.equal(icoBuf.readUInt8(23), 32)

    // Third entry: 48x48
    assert.equal(icoBuf.readUInt8(38), 48)
    assert.equal(icoBuf.readUInt8(39), 48)
  })
})
