import { BaseSeeder } from '@adonisjs/lucid/seeders'
import BrandSetting from '#models/brand_setting'
import { BrandFaviconService } from '#services/brand_favicon_service'
import { FilesService } from '#services/files_service'
import app from '@adonisjs/core/services/app'
import logger from '@adonisjs/core/services/logger'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

export default class BrandSettingSeeder extends BaseSeeder {
  async run() {
    const defaultSettings = [
      {
        key: 'store_description',
        value:
          'Direct Importer of Premium Quality Laminated Marine Plywood and other Industrial Supplies.',
      },
      {
        key: 'company_name',
        value: 'Pentacore',
      },
      {
        key: 'company_email',
        value: 'support@pentacore.ph',
      },
      {
        key: 'company_location',
        value: 'Mandaluyong City, Metro Manila, Philippines',
      },
      {
        key: 'company_phone',
        value: '092347523',
      },
      {
        key: 'company_viber',
        value: '092347523',
      },
      {
        key: 'company_viber_url',
        value: 'viber://chat?number=092347523',
      },
      {
        key: 'company_facebook',
        value: 'PENTACORE',
      },
      {
        key: 'company_facebook_url',
        value: 'https://facebook.com/pentacore',
      },
      {
        key: 'company_telegram',
        value: '092347523',
      },
      {
        key: 'company_telegram_url',
        value: 'https://t.me/pentacore',
      },
      {
        key: 'primary_color',
        value: '#0d47a1',
      },
      {
        key: 'store_logo',
        value: { url: '/uploads/brand/pentacore-icon-blue-3x.png' },
      },
      {
        key: 'portal_logo',
        value: { url: '/uploads/brand/pentacore-icon-white-3x.png' },
      },
      {
        key: 'logo',
        value: { url: '/uploads/brand/pentacore-icon-blue-3x.png' },
      },
      {
        key: 'login_banner',
        value: { url: '/uploads/brand/banner.png' },
      },
    ]

    for (const setting of defaultSettings) {
      await BrandSetting.updateOrCreate({ key: setting.key }, { value: setting.value })
    }

    // -----------------------------------------------------------------
    // Generate multi-size platform favicons using BrandFaviconService
    // -----------------------------------------------------------------
    const filesService = new FilesService()
    const faviconService = new BrandFaviconService(filesService)

    // 1. Generate Store Favicons
    await this.seedStoreFavicons(faviconService)

    // 2. Generate Portal Favicons
    await this.seedPortalFavicons(faviconService)
  }

  private async seedStoreFavicons(faviconService: BrandFaviconService): Promise<void> {
    const rootPath = fileURLToPath(app.appRoot)
    const candidatePaths = [
      app.makePath('uploads/brand/pentacore-icon-blue-3x.png'),
      path.resolve(process.cwd(), 'uploads/brand/pentacore-icon-blue-3x.png'),
      path.resolve(rootPath, '../../uploads/brand/pentacore-icon-blue-3x.png'),
      path.resolve(rootPath, 'uploads/brand/pentacore-icon-blue-3x.png'),
      path.resolve(rootPath, '../../frontend/apps/store/public/favicon-192x192.png'),
    ]

    const storeIconPath = candidatePaths.find((p) => fs.existsSync(p))

    if (storeIconPath) {
      try {
        const storeBuffer = await fs.promises.readFile(storeIconPath)
        await faviconService.generateFromBuffer(storeBuffer, 'store')
        logger.info('Seeded store multi-size favicons successfully from %s', storeIconPath)
        return
      } catch (err) {
        logger.error('Failed to generate store favicons during seeding: %O', err)
      }
    }

    // Fallback if source image file not found on disk
    await BrandSetting.updateOrCreate(
      { key: 'store_favicon' },
      { value: { url: '/uploads/brand-assets/favicons/store/favicon-32x32.png' } }
    )
    await BrandSetting.updateOrCreate(
      { key: 'favicon' },
      { value: { url: '/uploads/brand-assets/favicons/store/favicon-32x32.png' } }
    )
  }

  private async seedPortalFavicons(faviconService: BrandFaviconService): Promise<void> {
    const rootPath = fileURLToPath(app.appRoot)
    const candidatePaths = [
      app.makePath('uploads/brand/pentacore-icon-white-3x.png'),
      path.resolve(process.cwd(), 'uploads/brand/pentacore-icon-white-3x.png'),
      path.resolve(rootPath, '../../uploads/brand/pentacore-icon-white-3x.png'),
      path.resolve(rootPath, 'uploads/brand/pentacore-icon-white-3x.png'),
      path.resolve(rootPath, '../../frontend/apps/portal/public/pentacore-icon-white-3x.png'),
    ]

    const portalIconPath = candidatePaths.find((p) => fs.existsSync(p))

    if (portalIconPath) {
      try {
        const portalBuffer = await fs.promises.readFile(portalIconPath)
        await faviconService.generateFromBuffer(portalBuffer, 'portal')
        logger.info('Seeded portal multi-size favicons successfully from %s', portalIconPath)
        return
      } catch (err) {
        logger.error('Failed to generate portal favicons during seeding: %O', err)
      }
    }

    // Fallback if source image file not found on disk
    await BrandSetting.updateOrCreate(
      { key: 'portal_favicon' },
      { value: { url: '/uploads/brand-assets/favicons/portal/favicon-32x32.png' } }
    )
  }
}
