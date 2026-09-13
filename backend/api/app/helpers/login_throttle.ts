import limiter from '@adonisjs/limiter/services/main'
import { errors } from '@adonisjs/limiter'
import type { HttpContext } from '@adonisjs/core/http'
import string from '@adonisjs/core/helpers/string'
import env from '#start/env'

export const CUSTOMER_EMPLOYEE_CONFIG = {
  requests: 5,
  duration: '15 mins',
  blockDuration: '15 mins',
} as const

export const ROOT_CONFIG = {
  requests: 3,
  duration: '15 mins',
  blockDuration: '30 mins',
} as const

export const TWO_FA_CONFIG = {
  requests: 5,
  duration: '15 mins',
  blockDuration: '15 mins',
} as const

export type LoginRole = 'customer_employee' | 'root'

export interface ThrottleResult {
  blocked: boolean
  remaining: number
  retryAfter: number
}

function getStoreName(): 'database' | 'memory' {
  if (process.env.NODE_ENV === 'test' || env.get('NODE_ENV') === 'test') {
    return 'memory'
  }
  return env.get('LIMITER_STORE') as 'database' | 'memory'
}

function getLimiter(role: LoginRole) {
  const store = getStoreName()
  const config = role === 'root' ? ROOT_CONFIG : CUSTOMER_EMPLOYEE_CONFIG
  return {
    limiter: limiter.use(store, {
      requests: config.requests,
      duration: config.duration,
      blockDuration: config.blockDuration,
    }),
    config,
  }
}

function getTwoFaLimiter() {
  const store = getStoreName()
  return {
    limiter: limiter.use(store, {
      requests: TWO_FA_CONFIG.requests,
      duration: TWO_FA_CONFIG.duration,
      blockDuration: TWO_FA_CONFIG.blockDuration,
    }),
    config: TWO_FA_CONFIG,
  }
}

export function getAccountThrottleKey(email: string): string {
  return `login:account:${email.toLowerCase().trim()}`
}

export function getTwoFaThrottleKey(userId: string): string {
  return `login:2fa:${userId}`
}

export function send429IfResponse(
  response: HttpContext['response'] | undefined,
  retryAfter: number
): void {
  if (!response) return
  const safeRetryAfter = Math.max(1, retryAfter)
  const minutes = Math.max(1, Math.ceil(safeRetryAfter / 60))
  const timeText = minutes === 1 ? '1 minute' : `${minutes} minutes`
  response
    .header('Retry-After', String(safeRetryAfter))
    .status(429)
    .send({
      code: 'E_TOO_MANY_LOGIN_ATTEMPTS',
      message: `Too many failed login attempts. Please try again in ${timeText}.`,
      retryAfter: safeRetryAfter,
    })
}

/**
 * Check if the account is currently throttled/locked before attempting credential verification.
 * If locked and a response object is provided, sends HTTP 429 with Retry-After and returns true.
 */
export async function checkLoginThrottle(
  email: string,
  role: LoginRole,
  response?: HttpContext['response']
): Promise<boolean> {
  const { limiter: throttleLimiter } = getLimiter(role)
  const key = getAccountThrottleKey(email)
  const state = await throttleLimiter.get(key)
  if (state && (state.remaining <= 0 || state.consumed >= state.limit) && state.availableIn > 0) {
    send429IfResponse(response, state.availableIn)
    return true
  }
  return false
}

/**
 * Record a failed login attempt for the account.
 * When the failure threshold is exhausted, the account is immediately blocked for blockDuration.
 * If blocked and a response object is provided, sends HTTP 429 with Retry-After.
 */
export async function recordLoginFailure(
  email: string,
  role: LoginRole,
  response?: HttpContext['response']
): Promise<ThrottleResult> {
  const { limiter: throttleLimiter, config } = getLimiter(role)
  const key = getAccountThrottleKey(email)

  const existing = await throttleLimiter.get(key)
  if (
    existing &&
    (existing.remaining <= 0 || existing.consumed >= existing.limit) &&
    existing.availableIn > 0
  ) {
    send429IfResponse(response, existing.availableIn)
    return { blocked: true, remaining: 0, retryAfter: existing.availableIn }
  }

  try {
    const res = await throttleLimiter.consume(key)
    if (res.consumed >= res.limit) {
      await throttleLimiter.block(key, config.blockDuration)
      const state = await throttleLimiter.get(key)
      const blockSeconds = string.seconds.parse(config.blockDuration)
      const retryAfter = state?.availableIn ?? blockSeconds
      send429IfResponse(response, retryAfter)
      return { blocked: true, remaining: 0, retryAfter }
    }
    return { blocked: false, remaining: res.remaining, retryAfter: 0 }
  } catch (error) {
    if (error instanceof errors.E_TOO_MANY_REQUESTS) {
      const retryAfter = error.response.availableIn
      send429IfResponse(response, retryAfter)
      return { blocked: true, remaining: 0, retryAfter }
    }
    throw error
  }
}

/**
 * Reset failed login attempt counter for the account on successful login.
 */
export async function resetLoginThrottle(email: string, role: LoginRole): Promise<void> {
  const { limiter: throttleLimiter } = getLimiter(role)
  const key = getAccountThrottleKey(email)
  await throttleLimiter.delete(key)
}

/**
 * Check if the user is currently throttled on 2FA challenge.
 */
export async function checkTwoFaThrottle(
  userId: string,
  response?: HttpContext['response']
): Promise<boolean> {
  const { limiter: throttleLimiter } = getTwoFaLimiter()
  const key = getTwoFaThrottleKey(userId)
  const state = await throttleLimiter.get(key)
  if (state && (state.remaining <= 0 || state.consumed >= state.limit) && state.availableIn > 0) {
    send429IfResponse(response, state.availableIn)
    return true
  }
  return false
}

/**
 * Record a failed 2FA attempt for the user.
 */
export async function recordTwoFaFailure(
  userId: string,
  response?: HttpContext['response']
): Promise<ThrottleResult> {
  const { limiter: throttleLimiter, config } = getTwoFaLimiter()
  const key = getTwoFaThrottleKey(userId)

  const existing = await throttleLimiter.get(key)
  if (
    existing &&
    (existing.remaining <= 0 || existing.consumed >= existing.limit) &&
    existing.availableIn > 0
  ) {
    send429IfResponse(response, existing.availableIn)
    return { blocked: true, remaining: 0, retryAfter: existing.availableIn }
  }

  try {
    const res = await throttleLimiter.consume(key)
    if (res.consumed >= res.limit) {
      await throttleLimiter.block(key, config.blockDuration)
      const state = await throttleLimiter.get(key)
      const blockSeconds = string.seconds.parse(config.blockDuration)
      const retryAfter = state?.availableIn ?? blockSeconds
      send429IfResponse(response, retryAfter)
      return { blocked: true, remaining: 0, retryAfter }
    }
    return { blocked: false, remaining: res.remaining, retryAfter: 0 }
  } catch (error) {
    if (error instanceof errors.E_TOO_MANY_REQUESTS) {
      const retryAfter = error.response.availableIn
      send429IfResponse(response, retryAfter)
      return { blocked: true, remaining: 0, retryAfter }
    }
    throw error
  }
}

/**
 * Reset 2FA failure counter on successful verification.
 */
export async function resetTwoFaThrottle(userId: string): Promise<void> {
  const { limiter: throttleLimiter } = getTwoFaLimiter()
  const key = getTwoFaThrottleKey(userId)
  await throttleLimiter.delete(key)
}

/**
 * Clears limiter storage (used primarily in test suites).
 */
export async function clearThrottleStorage(): Promise<void> {
  const store = getStoreName()
  await limiter.clear([store])
}
