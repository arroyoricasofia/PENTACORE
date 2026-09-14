import { BaseSchema } from '@adonisjs/lucid/schema'

export default class extends BaseSchema {
  protected tableName = 'users'

  async up() {
    // 1. Sanitize empty/whitespace contact_no values to NULL
    await this.db.rawQuery(`
      UPDATE ${this.tableName}
      SET contact_no = NULL
      WHERE contact_no IS NOT NULL AND trim(contact_no) = '';
    `)

    // 2. Sanitize any legacy malformed or non-compliant contact_no values to NULL
    await this.db.rawQuery(`
      UPDATE ${this.tableName}
      SET contact_no = NULL
      WHERE contact_no IS NOT NULL
        AND (
          length(trim(contact_no)) < 7 OR
          length(trim(contact_no)) > 25 OR
          trim(contact_no) !~ '^[0-9\\s\\-.()/+]+$' OR
          trim(contact_no) !~ '^[+(\\d].*[\\d)]$' OR
          trim(contact_no) ~ '[.\\-/]{2,}' OR
          length(regexp_replace(contact_no, '\\D', '', 'g')) < 7 OR
          length(regexp_replace(contact_no, '\\D', '', 'g')) > 15 OR
          regexp_replace(contact_no, '\\D', '', 'g') ~ '^(\\d)\\1+$'
        );
    `)

    // 3. Add PostgreSQL CHECK constraint for phone number validation
    await this.db.rawQuery(`
      ALTER TABLE ${this.tableName}
      ADD CONSTRAINT users_contact_no_check
      CHECK (
        contact_no IS NULL OR
        (
          length(trim(contact_no)) >= 7 AND
          length(trim(contact_no)) <= 25 AND
          trim(contact_no) ~ '^[0-9\\s\\-.()/+]+$' AND
          trim(contact_no) ~ '^[+(\\d].*[\\d)]$' AND
          trim(contact_no) !~ '[.\\-/]{2,}' AND
          (length(contact_no) - length(replace(contact_no, '+', ''))) <= 1 AND
          (contact_no !~ '\\+' OR trim(contact_no) ~ '^(\\+?|\\(\\+)') AND
          length(regexp_replace(contact_no, '\\D', '', 'g')) >= 7 AND
          length(regexp_replace(contact_no, '\\D', '', 'g')) <= 15 AND
          regexp_replace(contact_no, '\\D', '', 'g') !~ '^(\\d)\\1+$'
        )
      );
    `)
  }

  async down() {
    await this.db.rawQuery(`
      ALTER TABLE ${this.tableName}
      DROP CONSTRAINT IF EXISTS users_contact_no_check;
    `)
  }
}
