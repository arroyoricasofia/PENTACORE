import logger from '@adonisjs/core/services/logger'
import ReleaseForm from '#models/release_form'
import User from '#models/user'
import { FileResourceType, FileType } from '@pentacore/models'
import { FilesService } from '#services/files_service'
import { generateReleaseFormHtml } from '#templates/release_form_template'
import { generateDeliveryReceiptHtml } from '#templates/delivery_receipt_template'
import { resolveBrandLogoDataUri } from '#helpers/brand_logo_resolver'
import drive from '@adonisjs/drive/services/main'
import db from '@adonisjs/lucid/services/db'
import { DateTime } from 'luxon'
import puppeteer from 'puppeteer'
import { buffer as streamToBuffer } from 'node:stream/consumers'
import { inject } from '@adonisjs/core'
import { Exception } from '@adonisjs/core/exceptions'

@inject()
export class ReleasingPdfService {
  constructor(protected filesService: FilesService) {}

  private isPdfBuffer(value: Buffer): boolean {
    if (!value.length) return false
    return value.subarray(0, 4).toString('utf8') === '%PDF'
  }

  async downloadReleaseForm(
    releaseId: string
  ): Promise<{ pdfBuffer: Buffer; releaseName: string }> {
    logger.info('Processing download request for release form ID: %s', releaseId)

    const releaseForm = await ReleaseForm.query()
      .where('id', releaseId)
      .preload('customerOrder', (query) => {
        query.preload('customer')
      })
      .preload('inventoryOrder', (ioQuery) => {
        ioQuery
          .preload('warehouse', (whQuery) => whQuery.preload('address'))
          .preload('transferOrder', (toQuery) =>
            toQuery.preload('fromWarehouse', (fwhQuery) => fwhQuery.preload('address'))
          )
      })
      .preload('warehouse')
      .preload('items', (query) => {
        query
          .preload('orderItem', (oi) => {
            oi.preload('variation', (v) => {
              v.preload('product')
            })
          })
          .preload('inventoryOrderItem', (ioi) => {
            ioi.preload('variation', (v) => {
              v.preload('product')
            })
          })
      })
      .preload('releaser', (rQuery) => {
        rQuery.preload('roles')
      })
      .preload('checker', (cQuery) => {
        cQuery.preload('roles')
      })
      .firstOrFail()

    const releaseName = releaseForm.releaseName || `release-form-${releaseId}`
    const lastModified = releaseForm.createdAt ? releaseForm.createdAt.toMillis() : 0

    // Check if an existing up-to-date PDF is available in storage
    const existingPdf = await this.filesService.findForResource(
      FileResourceType.RELEASE_FORM,
      releaseId,
      FileType.PDF
    )
    if (existingPdf && existingPdf.createdAt && existingPdf.createdAt.toMillis() >= lastModified) {
      try {
        const exists = await drive.use(existingPdf.disk as any).exists(existingPdf.getPathOnDisk())
        if (exists) {
          logger.info('Serving cached PDF from storage for release ID: %s', releaseId)
          const pdfStream = await drive
            .use(existingPdf.disk as any)
            .getStream(existingPdf.getPathOnDisk())
          const pdfBuffer = Buffer.from(await streamToBuffer(pdfStream))

          if (this.isPdfBuffer(pdfBuffer)) {
            return { pdfBuffer, releaseName }
          }
        }
      } catch (err) {
        logger.warn('Failed to read cached PDF for release ID: %s, regenerating...', releaseId, err)
      }
    }

    logger.info('Generating PDF for release ID: %s', releaseId)
    const pdfBuffer = await this.generateReleaseFormBuffer(releaseForm)

    try {
      const fileName = `releases/pdfs/${releaseName}_${DateTime.now().toMillis()}.pdf`
      await this.filesService.uploadBuffer(pdfBuffer, fileName, {
        resourceType: FileResourceType.RELEASE_FORM,
        resourceId: releaseId,
        fileType: FileType.PDF,
      })
      logger.info('Saved generated PDF to storage: %s', fileName)
    } catch (err) {
      logger.error('Failed to save generated PDF to storage for release ID: %s', releaseId, err)
    }

    return { pdfBuffer, releaseName }
  }

  private async generateReleaseFormBuffer(releaseForm: ReleaseForm): Promise<Buffer> {
    const logoDataUri = await resolveBrandLogoDataUri()
    const htmlContent = generateReleaseFormHtml(releaseForm, logoDataUri)

    const launchOptions: Parameters<typeof puppeteer.launch>[0] = {
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--no-first-run',
        '--no-zygote',
        '--disable-extensions',
      ],
    }
    if (process.env.PUPPETEER_EXECUTABLE_PATH) {
      launchOptions.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH
    } else {
      launchOptions.channel = 'chrome'
    }

    const browser = await puppeteer.launch(launchOptions)

    try {
      const page = await browser.newPage()
      await page.setContent(htmlContent, { waitUntil: 'domcontentloaded' })

      const pdfBuffer = await page.pdf({
        format: 'A4',
        landscape: true,
        printBackground: true,
      })

      logger.info('Successfully generated PDF buffer for release ID: %s', releaseForm.id)
      return Buffer.from(pdfBuffer)
    } finally {
      await browser.close()
    }
  }

  async downloadDeliveryReceiptPdf(
    releaseId: string
  ): Promise<{ pdfBuffer: Buffer; releaseName: string }> {
    logger.info('Processing delivery receipt download request for release ID: %s', releaseId)

    const releaseForm = await ReleaseForm.query()
      .where('id', releaseId)
      .preload('customerOrder', (query) => {
        query.preload('customer', (customerQuery) => {
          customerQuery.preload('customerProfile')
        })
      })
      .preload('inventoryOrder', (ioQuery) => {
        ioQuery
          .preload('warehouse', (whQuery) => whQuery.preload('address'))
          .preload('transferOrder', (toQuery) =>
            toQuery.preload('fromWarehouse', (fwhQuery) => fwhQuery.preload('address'))
          )
      })
      .preload('warehouse')
      .preload('items', (query) => {
        query
          .preload('orderItem', (oi) => {
            oi.preload('variation', (v) => {
              v.preload('product', (pq) => pq.preload('category'))
            })
          })
          .preload('inventoryOrderItem', (ioi) => {
            ioi.preload('variation', (v) => {
              v.preload('product', (pq) => pq.preload('category'))
            })
          })
      })
      .preload('releaser', (rQuery) => {
        rQuery.preload('roles')
      })
      .preload('checker', (cQuery) => {
        cQuery.preload('roles')
      })
      .firstOrFail()

    if (releaseForm.inventoryOrderId) {
      throw new Exception('Delivery receipts are not applicable for transfer order releases', {
        status: 400,
      })
    }

    // Storage path prefix — unchanged from existing convention
    const releaseName = releaseForm.releaseName
      ? `${releaseForm.releaseName}-delivery-receipt`
      : `delivery-receipt-${releaseId}`

    // Download-facing filename: DR-MM-YYYY-NNN
    const downloadName = releaseForm.createdAt
      ? `DR-${releaseForm.createdAt.toFormat('MM')}-${releaseForm.createdAt.toFormat('yyyy')}-${String(releaseForm.releaseNumber).padStart(3, '0')}`
      : `DR-${releaseId}`

    const lastModified = releaseForm.createdAt ? releaseForm.createdAt.toMillis() : 0

    // Check if an existing up-to-date PDF is available in storage
    const existingPdf = await this.filesService.findForResource(
      FileResourceType.DELIVERY_RECEIPT,
      releaseId,
      FileType.PDF
    )
    if (existingPdf && existingPdf.createdAt && existingPdf.createdAt.toMillis() >= lastModified) {
      try {
        const exists = await drive.use(existingPdf.disk as any).exists(existingPdf.getPathOnDisk())
        if (exists) {
          logger.info(
            'Serving cached delivery receipt PDF from storage for release ID: %s',
            releaseId
          )
          const pdfStream = await drive
            .use(existingPdf.disk as any)
            .getStream(existingPdf.getPathOnDisk())
          const pdfBuffer = Buffer.from(await streamToBuffer(pdfStream))

          if (this.isPdfBuffer(pdfBuffer)) {
            return { pdfBuffer, releaseName: downloadName }
          }
        }
      } catch (err) {
        logger.warn(
          'Failed to read cached delivery receipt PDF for release ID: %s, regenerating...',
          releaseId,
          err
        )
      }
    }

    logger.info('Generating new delivery receipt PDF for release ID: %s', releaseId)
    const pdfBuffer = await this.generateDeliveryReceiptBuffer(releaseForm)

    try {
      const fileName = `releases/delivery-receipts/${releaseName}_${DateTime.now().toMillis()}.pdf`
      await this.filesService.uploadBuffer(pdfBuffer, fileName, {
        resourceType: FileResourceType.DELIVERY_RECEIPT,
        resourceId: releaseId,
        fileType: FileType.PDF,
      })
      logger.info('Saved generated delivery receipt PDF to storage: %s', fileName)
    } catch (err) {
      logger.error(
        'Failed to save generated delivery receipt PDF to storage for release ID: %s',
        releaseId,
        err
      )
    }

    return { pdfBuffer, releaseName: downloadName }
  }

  private async generateDeliveryReceiptBuffer(releaseForm: ReleaseForm): Promise<Buffer> {
    const preparedByName = releaseForm.releaser
      ? `${releaseForm.releaser.firstName} ${releaseForm.releaser.lastName}`.trim().toUpperCase()
      : undefined
    const checkByName = releaseForm.checker
      ? `${releaseForm.checker.firstName} ${releaseForm.checker.lastName}`.trim().toUpperCase()
      : undefined

    let salesManagerName: string | undefined
    try {
      const auditLog = await db
        .from('audit_logs')
        .where('event', 'quotation.created')
        .where('auditable_type', 'CustomerOrder')
        .where('auditable_id', releaseForm.customerOrder.id)
        .first()

      if (auditLog?.actor_id) {
        const salesManagerUser = await User.find(auditLog.actor_id)
        if (salesManagerUser) {
          salesManagerName = `${salesManagerUser.firstName} ${salesManagerUser.lastName}`.trim()
        }
      }
    } catch {
      // Ignore if audit log lookup fails, falls back to ONLINE ORDER
    }

    const logoDataUri = await resolveBrandLogoDataUri()
    const htmlContent = generateDeliveryReceiptHtml(
      releaseForm,
      preparedByName,
      checkByName,
      salesManagerName,
      undefined,
      undefined,
      logoDataUri
    )

    const launchOptions: Parameters<typeof puppeteer.launch>[0] = {
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--no-first-run',
        '--no-zygote',
        '--disable-extensions',
      ],
    }
    if (process.env.PUPPETEER_EXECUTABLE_PATH) {
      launchOptions.executablePath = process.env.PUPPETEER_EXECUTABLE_PATH
    } else {
      launchOptions.channel = 'chrome'
    }

    const browser = await puppeteer.launch(launchOptions)

    try {
      const page = await browser.newPage()
      await page.setContent(htmlContent, { waitUntil: 'domcontentloaded' })

      const pdfBuffer = await page.pdf({
        width: '210mm',
        height: '297mm',
        landscape: false,
        printBackground: true,
      })

      logger.info(
        'Successfully generated delivery receipt PDF buffer for release ID: %s',
        releaseForm.id
      )
      return Buffer.from(pdfBuffer)
    } finally {
      await browser.close()
    }
  }
}
