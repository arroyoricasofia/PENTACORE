import { test } from '@japa/runner'
import {
  checkLoginThrottle,
  recordLoginFailure,
  resetLoginThrottle,
  checkTwoFaThrottle,
  recordTwoFaFailure,
  resetTwoFaThrottle,
  clearThrottleStorage,
  getAccountThrottleKey,
} from '#helpers/login_throttle'

test.group('Login throttle helper', (group) => {
  group.each.setup(async () => {
    await clearThrottleStorage()
  })

  group.each.teardown(async () => {
    await clearThrottleStorage()
  })

  test('checkLoginThrottle returns false when no prior failures exist', async ({ assert }) => {
    const isBlocked = await checkLoginThrottle('fresh.user@example.com', 'customer_employee')
    assert.isFalse(isBlocked)
  })

  test('recordLoginFailure decrements remaining attempts and does not block before limit', async ({
    assert,
  }) => {
    const email = 'customer.test@example.com'

    // First 4 failures should decrement remaining and not be blocked
    const r1 = await recordLoginFailure(email, 'customer_employee')
    assert.isFalse(r1.blocked)
    assert.equal(r1.remaining, 4)

    const r2 = await recordLoginFailure(email, 'customer_employee')
    assert.isFalse(r2.blocked)
    assert.equal(r2.remaining, 3)

    const r3 = await recordLoginFailure(email, 'customer_employee')
    assert.isFalse(r3.blocked)
    assert.equal(r3.remaining, 2)

    const r4 = await recordLoginFailure(email, 'customer_employee')
    assert.isFalse(r4.blocked)
    assert.equal(r4.remaining, 1)

    // Account should still not be blocked
    const isBlocked = await checkLoginThrottle(email, 'customer_employee')
    assert.isFalse(isBlocked)
  })

  test('recordLoginFailure blocks customer/employee account on 5th consecutive failure', async ({
    assert,
  }) => {
    const email = 'lockout.target@example.com'

    for (let i = 1; i <= 4; i++) {
      const res = await recordLoginFailure(email, 'customer_employee')
      assert.isFalse(res.blocked)
    }

    // 5th failure must trigger lockout
    const res5 = await recordLoginFailure(email, 'customer_employee')
    assert.isTrue(res5.blocked)
    assert.equal(res5.remaining, 0)
    assert.isAbove(res5.retryAfter, 0)

    // checkLoginThrottle must now report blocked
    const isBlocked = await checkLoginThrottle(email, 'customer_employee')
    assert.isTrue(isBlocked)
  })

  test('resetLoginThrottle immediately unlocks account and clears failure count', async ({
    assert,
  }) => {
    const email = 'reset.user@example.com'

    // Fail 5 times to lock out
    for (let i = 1; i <= 5; i++) {
      await recordLoginFailure(email, 'customer_employee')
    }
    assert.isTrue(await checkLoginThrottle(email, 'customer_employee'))

    // Reset upon successful login
    await resetLoginThrottle(email, 'customer_employee')

    // Account is now unlocked
    assert.isFalse(await checkLoginThrottle(email, 'customer_employee'))

    // Next failure starts fresh
    const fresh = await recordLoginFailure(email, 'customer_employee')
    assert.isFalse(fresh.blocked)
    assert.equal(fresh.remaining, 4)
  })

  test('root role locks out after 3 failures (stricter policy)', async ({ assert }) => {
    const rootEmail = 'root.admin@pentacore.com'

    const r1 = await recordLoginFailure(rootEmail, 'root')
    assert.isFalse(r1.blocked)
    assert.equal(r1.remaining, 2)

    const r2 = await recordLoginFailure(rootEmail, 'root')
    assert.isFalse(r2.blocked)
    assert.equal(r2.remaining, 1)

    // 3rd failure locks out root
    const r3 = await recordLoginFailure(rootEmail, 'root')
    assert.isTrue(r3.blocked)
    assert.equal(r3.remaining, 0)
    assert.isAbove(r3.retryAfter, 0)

    assert.isTrue(await checkLoginThrottle(rootEmail, 'root'))

    // Reset works for root as well
    await resetLoginThrottle(rootEmail, 'root')
    assert.isFalse(await checkLoginThrottle(rootEmail, 'root'))
  })

  test('two-factor throttle locks out after 5 failures and resets on success', async ({
    assert,
  }) => {
    const userId = 'usr_test_mfa_12345'

    assert.isFalse(await checkTwoFaThrottle(userId))

    for (let i = 1; i <= 4; i++) {
      const res = await recordTwoFaFailure(userId)
      assert.isFalse(res.blocked)
      assert.equal(res.remaining, 5 - i)
    }

    // 5th 2FA failure locks out
    const res5 = await recordTwoFaFailure(userId)
    assert.isTrue(res5.blocked)
    assert.equal(res5.remaining, 0)
    assert.isAbove(res5.retryAfter, 0)

    assert.isTrue(await checkTwoFaThrottle(userId))

    // Reset 2FA throttle
    await resetTwoFaThrottle(userId)
    assert.isFalse(await checkTwoFaThrottle(userId))
  })

  test('email normalization maps uppercase and whitespace to identical throttle key', async ({
    assert,
  }) => {
    const emailA = '  User.Test@PENTACORE.ph '
    const emailB = 'user.test@pentacore.ph'

    assert.equal(getAccountThrottleKey(emailA), getAccountThrottleKey(emailB))
    assert.equal(getAccountThrottleKey(emailA), 'login:account:user.test@pentacore.ph')

    // Failing on emailA should decrement count under the normalized key
    await recordLoginFailure(emailA, 'customer_employee')
    const res = await recordLoginFailure(emailB, 'customer_employee')
    assert.equal(res.remaining, 3) // 5 - 2 = 3
  })

  test('mock response receives 429 status and Retry-After header when blocked', async ({
    assert,
  }) => {
    const email = 'header.test@example.com'
    for (let i = 1; i <= 4; i++) {
      await recordLoginFailure(email, 'customer_employee')
    }

    let statusSent = 0
    const headersSent: Record<string, string> = {}
    let bodySent: any = null

    const mockResponse: any = {
      header(name: string, value: string) {
        headersSent[name] = value
        return this
      },
      status(code: number) {
        statusSent = code
        return this
      },
      send(body: any) {
        bodySent = body
        return this
      },
    }

    const res5 = await recordLoginFailure(email, 'customer_employee', mockResponse)
    assert.isTrue(res5.blocked)
    assert.equal(statusSent, 429)
    assert.isDefined(headersSent['Retry-After'])
    assert.equal(bodySent?.code, 'E_TOO_MANY_LOGIN_ATTEMPTS')
    assert.isAbove(bodySent?.retryAfter, 0)
  })
})
