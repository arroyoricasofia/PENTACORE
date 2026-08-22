import { BaseCommand } from '@adonisjs/core/ace'
import { type CommandOptions } from '@adonisjs/core/types/ace'
import { DateTime } from 'luxon'
import cache from '@adonisjs/cache/services/main'

const PSGC_BASE = 'https://psgc.cloud/api/v2'

interface PsgcProvinceRaw {
  code: string
  name: string
  region: string
}

interface PsgcCityRaw {
  code: string
  name: string
  type: string
  province: string
  province_code?: string
  region?: string
  region_code?: string
  regionCode?: string
}

export default class SyncPsgc extends BaseCommand {
  static commandName = 'sync:psgc'
  static description =
    'Syncs PSGC provinces and cities/municipalities from psgc.cloud into the local database'

  static options: CommandOptions = { startApp: true }

  async run() {
    const { default: PsgcProvince } = await import('#models/psgc_province')
    const { default: PsgcCityMunicipality } = await import('#models/psgc_city_municipality')

    const now = DateTime.now()

    // ── 1. Fetch Provinces ────────────────────────────────────────────────────
    this.logger.info('Fetching provinces from psgc.cloud...')
    const provResponse = await fetch(`${PSGC_BASE}/provinces`)
    const provJson: any = await provResponse.json()
    const provinces: PsgcProvinceRaw[] = Array.isArray(provJson) ? provJson : (provJson.data ?? [])
    this.logger.info(`  → ${provinces.length} provinces received`)

    // ── 2. Fetch Cities/Municipalities ────────────────────────────────────────
    this.logger.info('Fetching cities/municipalities from psgc.cloud...')
    const cityResponse = await fetch(`${PSGC_BASE}/cities-municipalities`)
    const cityJson: any = await cityResponse.json()
    const cities: PsgcCityRaw[] = Array.isArray(cityJson) ? cityJson : (cityJson.data ?? [])
    this.logger.info(`  → ${cities.length} cities/municipalities received`)

    // ── 3. Upsert Provinces ───────────────────────────────────────────────────
    this.logger.info('Upserting provinces...')
    const provinceChunks = this.chunk(provinces, 100)
    for (const chunk of provinceChunks) {
      await PsgcProvince.updateOrCreateMany(
        'code',
        chunk.map((p) => ({
          code: p.code,
          name: p.name.trim(),
          region: p.region ?? '',
          syncedAt: now,
        }))
      )
    }
    this.logger.info(`  → ${provinces.length} provinces upserted`)

    // ── 4. Build province name → code lookup ─────────────────────────────────
    const allProvinces = await PsgcProvince.all()
    const provinceByName = new Map(allProvinces.map((p) => [p.name.toLowerCase().trim(), p.code]))
    const provinceByCode = new Map(allProvinces.map((p) => [p.code, p.name]))

    // ── 5. Upsert Cities ─────────────────────────────────────────────────────
    this.logger.info('Upserting cities/municipalities...')
    const cityChunks = this.chunk(cities, 200)
    for (const chunk of cityChunks) {
      await PsgcCityMunicipality.updateOrCreateMany(
        'code',
        chunk.map((c: any) => {
          const isNcr =
            c.code.startsWith('13') ||
            (typeof c.region === 'string' &&
              (c.region.toLowerCase().includes('ncr') ||
                c.region.toLowerCase().includes('national capital region'))) ||
            c.regionCode === '130000000' ||
            c.region_code === '130000000'

          const rawProvName =
            typeof c.province === 'string' && c.province.trim() !== '' ? c.province.trim() : null
          const rawProvCode =
            typeof c.province_code === 'string' && c.province_code.trim() !== ''
              ? c.province_code.trim()
              : typeof c.provinceCode === 'string' && c.provinceCode.trim() !== ''
                ? c.provinceCode.trim()
                : null

          let resolvedCode =
            rawProvCode ??
            (rawProvName ? (provinceByName.get(rawProvName.toLowerCase()) ?? null) : null)

          // Strip Sarangani from non-Sarangani entities.
          // The 7 municipalities of Sarangani province have PSGC codes starting with '1265'.
          // Any other entity (especially NCR) assigned Sarangani by the upstream API is a data error.
          const isSarangani =
            resolvedCode === '126500000' || rawProvName?.toLowerCase() === 'sarangani'
          if (isNcr || (isSarangani && !c.code.startsWith('1265'))) {
            resolvedCode = null
          }

          // Final validation: only accept codes that exist in our psgc_provinces table
          const verifiedCode =
            resolvedCode && provinceByCode.has(resolvedCode) ? resolvedCode : null
          const resolvedName = verifiedCode ? (provinceByCode.get(verifiedCode) ?? null) : null

          return {
            code: c.code,
            name: c.name.trim(),
            type: c.type ?? '',
            provinceCode: verifiedCode,
            province: resolvedName,
            syncedAt: now,
          }
        })
      )
    }
    this.logger.info(`  → ${cities.length} cities/municipalities upserted`)

    // Invalidate cached PSGC keys so fresh data is immediately served
    await cache.delete({ key: 'psgc_provinces' })
    await cache.delete({ key: 'psgc_cities_all' })

    this.logger.success('PSGC sync complete!')
  }

  private chunk<T>(arr: T[], size: number): T[][] {
    const result: T[][] = []
    for (let i = 0; i < arr.length; i += size) {
      result.push(arr.slice(i, i + size))
    }
    return result
  }
}
