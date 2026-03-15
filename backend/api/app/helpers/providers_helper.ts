import { PROVIDER } from '@pentacore/models'

type ProviderProfile = Record<string, unknown> | null | undefined

type ProviderNames = {
  firstName: string
  lastName: string
}

const EMPTY_NAMES: ProviderNames = {
  firstName: '',
  lastName: '',
}

export const getNames = (provider: PROVIDER, original: ProviderProfile): ProviderNames => {
  const profile = (original ?? {}) as Record<string, unknown>

  switch (provider) {
    case PROVIDER.GOOGLE:
      return {
        firstName: typeof profile.given_name === 'string' ? profile.given_name : '',
        lastName: typeof profile.family_name === 'string' ? profile.family_name : '',
      }
    case PROVIDER.FACEBOOK:
      return {
        firstName: typeof profile.first_name === 'string' ? profile.first_name : '',
        lastName: typeof profile.last_name === 'string' ? profile.last_name : '',
      }
    default:
      return EMPTY_NAMES
  }
}

export const getRefreshToken = (token: unknown): string | null => {
  if (!token || typeof token !== 'object' || !('refreshToken' in token)) {
    return null
  }

  const refreshToken = token.refreshToken
  return typeof refreshToken === 'string' ? refreshToken : null
}
