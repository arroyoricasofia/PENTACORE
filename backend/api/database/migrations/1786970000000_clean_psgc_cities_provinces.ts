import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'psgc_cities_municipalities'

  async up() {
    // 1. Clear NCR cities — NCR has no province
    this.schema.raw(`
      UPDATE ${this.tableName}
      SET province_code = NULL, province = NULL
      WHERE code LIKE '13%'
    `)

    // 2. Clear invalid Sarangani assignments on any city NOT in Sarangani
    //    Real Sarangani municipalities have codes starting with '1265'
    this.schema.raw(`
      UPDATE ${this.tableName}
      SET province_code = NULL, province = NULL
      WHERE (province_code = '126500000' OR LOWER(province) = 'sarangani')
        AND code NOT LIKE '1265%'
    `)

    // 3. Clear any orphaned province_code not found in psgc_provinces
    this.schema.raw(`
      UPDATE ${this.tableName}
      SET province_code = NULL, province = NULL
      WHERE province_code IS NOT NULL
        AND province_code NOT IN (SELECT code FROM psgc_provinces)
    `)

    // 4. Ensure province name is NULL wherever province_code is NULL or empty
    this.schema.raw(`
      UPDATE ${this.tableName}
      SET province = NULL
      WHERE province_code IS NULL OR TRIM(province_code) = ''
    `)

    // 5. Clear blank/whitespace province names
    this.schema.raw(`
      UPDATE ${this.tableName}
      SET province = NULL
      WHERE province IS NOT NULL AND TRIM(province) = ''
    `)

    // 6. Canonicalize province name for rows with valid province_code
    this.schema.raw(`
      UPDATE ${this.tableName}
      SET province = (
        SELECT name FROM psgc_provinces
        WHERE psgc_provinces.code = ${this.tableName}.province_code
      )
      WHERE province_code IS NOT NULL AND TRIM(province_code) != ''
    `)
  }

  async down() {
    // No-op rollback since cleanup normalizes inconsistent data
  }
}
