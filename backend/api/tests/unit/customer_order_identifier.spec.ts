import { test } from '@japa/runner'

test.group('Customer Order identifier resolution logic', () => {
  function matchOrderIdentifier(orderId: string): {
    strategy: 'tracking_id_number' | 'uuid' | 'invalid'
    value?: number | string
  } {
    const trimmed = orderId.trim()
    const ordMatch = trimmed.match(/^ORD-0*(\d+)$/i)

    if (ordMatch) {
      return { strategy: 'tracking_id_number', value: Number.parseInt(ordMatch[1], 10) }
    }

    if (/^\d+$/.test(trimmed)) {
      return { strategy: 'tracking_id_number', value: Number.parseInt(trimmed, 10) }
    }

    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)
    if (isUuid) {
      return { strategy: 'uuid', value: trimmed }
    }

    return { strategy: 'invalid' }
  }

  test('resolves padded ORD-XXXX tracking IDs to integer tracking numbers', ({ assert }) => {
    const result1 = matchOrderIdentifier('ORD-000012')
    assert.equal(result1.strategy, 'tracking_id_number')
    assert.equal(result1.value, 12)

    const result2 = matchOrderIdentifier('ORD-000123')
    assert.equal(result2.strategy, 'tracking_id_number')
    assert.equal(result2.value, 123)

    const result3 = matchOrderIdentifier('ord-5')
    assert.equal(result3.strategy, 'tracking_id_number')
    assert.equal(result3.value, 5)
  })

  test('resolves numeric string tracking IDs to integers', ({ assert }) => {
    const result = matchOrderIdentifier('42')
    assert.equal(result.strategy, 'tracking_id_number')
    assert.equal(result.value, 42)
  })

  test('resolves valid UUIDs to uuid strategy', ({ assert }) => {
    const uuid = 'a1b2c3d4-e5f6-7890-abcd-ef1234567890'
    const result = matchOrderIdentifier(uuid)
    assert.equal(result.strategy, 'uuid')
    assert.equal(result.value, uuid)
  })

  test('marks malformed non-UUID strings as invalid without crashing', ({ assert }) => {
    const result1 = matchOrderIdentifier('ORD-INVALID')
    assert.equal(result1.strategy, 'invalid')

    const result2 = matchOrderIdentifier('random-slug-text')
    assert.equal(result2.strategy, 'invalid')

    const result3 = matchOrderIdentifier('undefined')
    assert.equal(result3.strategy, 'invalid')
  })
})
