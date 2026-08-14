import { test } from '@japa/runner'
import { generateTemporaryPassword } from '#helpers/generate_temporary_password'

test.group('Temporary password generator', () => {
  test('generates passwords with exactly one special character and no hyphens', ({ assert }) => {
    for (let attempt = 0; attempt < 100; attempt++) {
      const password = generateTemporaryPassword()
      const specialCharacters = password.match(/[@$!%*?&]/g) ?? []

      assert.lengthOf(password, 12)
      assert.notInclude(password, '-')
      assert.match(password, /^[A-Za-z0-9@$!%*?&]+$/)
      assert.match(password, /[A-Z]/)
      assert.match(password, /[a-z]/)
      assert.match(password, /\d/)
      assert.lengthOf(specialCharacters, 1)
    }
  })
})
