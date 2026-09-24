import { test } from '@japa/runner'
import { ProductUpdateReturnPolicyRequestSchema } from '@pentacore/validators'

test.group('ProductUpdateReturnPolicyRequestSchema', () => {
  test('allows clearing return policy by passing returnPolicyId: null', ({ assert }) => {
    const result = ProductUpdateReturnPolicyRequestSchema.safeParse({ returnPolicyId: null })
    assert.isTrue(result.success)
    if (result.success) {
      assert.isNull(result.data.returnPolicyId)
    }
  })

  test('allows assigning an existing return policy by ID', ({ assert }) => {
    const result = ProductUpdateReturnPolicyRequestSchema.safeParse({ returnPolicyId: 5 })
    assert.isTrue(result.success)
    if (result.success) {
      assert.equal(result.data.returnPolicyId, 5)
    }
  })

  test('allows creating and assigning a new return policy object', ({ assert }) => {
    const result = ProductUpdateReturnPolicyRequestSchema.safeParse({
      returnPolicy: {
        name: 'New Return Policy',
        content: '<p>Policy content here</p>',
      },
    })
    assert.isTrue(result.success)
    if (result.success) {
      assert.equal(result.data.returnPolicy?.name, 'New Return Policy')
    }
  })

  test('rejects when both returnPolicyId and returnPolicy are provided', ({ assert }) => {
    const result = ProductUpdateReturnPolicyRequestSchema.safeParse({
      returnPolicyId: 5,
      returnPolicy: {
        name: 'New Return Policy',
        content: '<p>Policy content here</p>',
      },
    })
    assert.isFalse(result.success)
  })

  test('rejects empty payload when neither returnPolicyId nor returnPolicy is provided', ({
    assert,
  }) => {
    const result = ProductUpdateReturnPolicyRequestSchema.safeParse({})
    assert.isFalse(result.success)
  })
})
