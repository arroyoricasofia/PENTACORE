// app/services/two_factor_service.ts
import { generateSecret, verify, generateURI } from 'otplib'
import qrcode from 'qrcode'
import type User from '#models/user'
import env from '#start/env'
import { decryptSecret, encryptSecret } from '#helpers/encryption_helper'
import { DateTime } from 'luxon'

export default class TwoFactorService {
  async generateSetupData(user: User) {
    const secret = generateSecret()

    const uri = generateURI({
      label: user.email,
      issuer: env.get('APP_NAME'),
      secret,
    })

    const qrCodeDataUrl = await qrcode.toDataURL(uri)

    return { secret, qrCodeDataUrl }
  }

  async verify(user: User, token: string): Promise<boolean> {
    if (!user.twoFactorSecret) return false
    const secret = decryptSecret(user.twoFactorSecret)
    const result = await verify({ token, secret, epochTolerance: 30 })
    return result.valid
  }

  async confirmSetup(user: User, plainSecret: string, token: string): Promise<string[]> {
    const result = await verify({ token, secret: plainSecret, epochTolerance: 30 })

    if (!result.valid) {
      throw new Error('Invalid code')
    }

    const recoveryCodes = this.generateRecoveryCodes()

    user.twoFactorSecret = encryptSecret(plainSecret)
    user.twoFactorRecoveryCodes = encryptSecret(JSON.stringify(recoveryCodes))
    user.twoFactorConfirmedAt = DateTime.now()
    await user.save()

    return recoveryCodes
  }

  async verifyRecoveryCode(user: User, code: string): Promise<boolean> {
    if (!user.twoFactorRecoveryCodes) return false

    const codes: string[] = JSON.parse(decryptSecret(user.twoFactorRecoveryCodes))
    const index = codes.indexOf(code.toUpperCase())

    if (index === -1) return false

    // Burn the used code
    codes.splice(index, 1)
    user.twoFactorRecoveryCodes = encryptSecret(JSON.stringify(codes))
    await user.save()

    return true
  }

  async disable(user: User) {
    user.twoFactorSecret = null
    user.twoFactorRecoveryCodes = null
    user.twoFactorConfirmedAt = null
    await user.save()
  }

  private generateRecoveryCodes(count = 8): string[] {
    return Array.from({ length: count }, () =>
      // XXXX-XXXX-XXXX format
      Array.from({ length: 3 }, () =>
        Math.random().toString(36).substring(2, 6).toUpperCase()
      ).join('-')
    )
  }
}
