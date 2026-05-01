import encryption from '@adonisjs/core/services/encryption'

export function encryptSecret(value: string): string {
  return encryption.encrypt(value)
}

export function decryptSecret(value: string): string {
  return encryption.decrypt(value) as string
}
