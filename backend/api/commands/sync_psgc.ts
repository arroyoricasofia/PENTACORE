import { BaseCommand } from '@adonisjs/core/ace'
import { type CommandOptions } from '@adonisjs/core/types/ace'
import { DateTime } from 'luxon'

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

    // ── 5. Upsert Cities ─────────────────────────────────────────────────────
    this.logger.info('Upserting cities/municipalities...')
    const cityChunks = this.chunk(cities, 200)
    for (const chunk of cityChunks) {
      await PsgcCityMunicipality.updateOrCreateMany(
        'code',
        chunk.map((c) => {
          const resolvedCode =
            c.province_code ?? provinceByName.get(c.province?.toLowerCase().trim() ?? '') ?? null
          return {
            code: c.code,
            name: c.name.trim(),
            type: c.type ?? '',
            provinceCode: resolvedCode,
            province: c.province?.trim() ?? null,
            syncedAt: now,
          }
        })
      )
    }
    this.logger.info(`  → ${cities.length} cities/municipalities upserted`)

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
