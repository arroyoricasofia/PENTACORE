import { BaseSeeder } from '@adonisjs/lucid/seeders'
import BrandSetting from '#models/brand_setting'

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
        key: 'store_favicon',
        value: { url: '/uploads/brand/pentacore-icon-blue-3x.png' },
      },
      {
        key: 'store_logo',
        value: { url: '/uploads/brand/pentacore-icon-blue-3x.png' },
      },
      {
        key: 'portal_favicon',
        value: { url: '/uploads/brand/pentacore-icon-white-3x.png' },
      },
      {
        key: 'portal_logo',
        value: { url: '/uploads/brand/pentacore-icon-white-3x.png' },
      },
      {
        key: 'favicon',
        value: { url: '/uploads/brand/pentacore-icon-blue-3x.png' },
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
  }
}
