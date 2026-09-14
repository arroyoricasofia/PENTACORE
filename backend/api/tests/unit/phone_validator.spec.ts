import { test } from '@japa/runner'
import { isValidPhoneNumber, phoneValidator, optionalPhoneValidator } from '@pentacore/validators'

test.group('phoneValidator and isValidPhoneNumber', () => {
  test('validates Philippine mobile and landline numbers', ({ assert }) => {
    assert.isTrue(isValidPhoneNumber('09171234567'))
    assert.isTrue(isValidPhoneNumber('09998765432'))
    assert.isTrue(isValidPhoneNumber('0917 123 4567'))
    assert.isTrue(isValidPhoneNumber('0917-123-4567'))
    assert.isTrue(isValidPhoneNumber('+639171234567'))
    assert.isTrue(isValidPhoneNumber('+63 917 123 4567'))
    assert.isTrue(isValidPhoneNumber('(+63) 917 123 4567'))
    assert.isTrue(isValidPhoneNumber('9171234567'))
    assert.isTrue(isValidPhoneNumber('(02) 8123-4567'))
    assert.isTrue(isValidPhoneNumber('+63 2 8123 4567'))
  })

  test('validates international numbers across countries', ({ assert }) => {
    assert.isTrue(isValidPhoneNumber('+1 415 555 2671'))
    assert.isTrue(isValidPhoneNumber('+1 (415) 555-2671'))
    assert.isTrue(isValidPhoneNumber('(415) 555-2671'))
    assert.isTrue(isValidPhoneNumber('+44 7911 123456'))
    assert.isTrue(isValidPhoneNumber('020 7946 0958'))
    assert.isTrue(isValidPhoneNumber('+81-90-1790-1347'))
    assert.isTrue(isValidPhoneNumber('+61 412 345 678'))
    assert.isTrue(isValidPhoneNumber('+65 6123 4567'))
    assert.isTrue(isValidPhoneNumber('0044 7911 123456'))
  })

  test('rejects invalid and empty numbers', ({ assert }) => {
    assert.isFalse(isValidPhoneNumber(''))
    assert.isFalse(isValidPhoneNumber('   '))
    assert.isFalse(isValidPhoneNumber(null))
    assert.isFalse(isValidPhoneNumber(undefined))
    assert.isFalse(isValidPhoneNumber('12345'))
    assert.isFalse(isValidPhoneNumber('abcdef'))
    assert.isFalse(isValidPhoneNumber('0917@123456'))
  })

  test('rejects sequential and dummy numbers', ({ assert }) => {
    assert.isFalse(isValidPhoneNumber('00000000000'))
    assert.isFalse(isValidPhoneNumber('11111111111'))
    assert.isFalse(isValidPhoneNumber('1234567'))
    assert.isFalse(isValidPhoneNumber('1234567890'))
    assert.isFalse(isValidPhoneNumber('0123456789'))
    assert.isFalse(isValidPhoneNumber('9876543210'))
    assert.isFalse(isValidPhoneNumber('12121212'))
    assert.isFalse(isValidPhoneNumber('111222333'))
  })

  test('validates phone numbers with Zod phoneValidator', ({ assert }) => {
    assert.isTrue(phoneValidator.safeParse('+639171234567').success)
    assert.isTrue(phoneValidator.safeParse('09171234567').success)
    assert.isFalse(phoneValidator.safeParse('1234567890').success)
    assert.isFalse(phoneValidator.safeParse('invalid').success)
  })

  test('validates optional phone numbers with Zod optionalPhoneValidator', ({ assert }) => {
    assert.isUndefined(optionalPhoneValidator.safeParse(undefined).data)
    assert.isUndefined(optionalPhoneValidator.safeParse(null).data)
    assert.isUndefined(optionalPhoneValidator.safeParse('').data)
    assert.isUndefined(optionalPhoneValidator.safeParse('   ').data)
    assert.isTrue(optionalPhoneValidator.safeParse('+63 917 123 4567').success)
    assert.isFalse(optionalPhoneValidator.safeParse('1234567890').success)
  })
})
