import factory from '@adonisjs/lucid/factories'
import OAuthProvider from '#models/o_auth_provider'
import { ProviderName } from '@pentacore/models'
import { UserFactory } from './user_factory.js'

const providers = Object.values(ProviderName)

export const OAuthProviderFactory = factory
  .define(OAuthProvider, ({ faker }) => {
    return {
      userProviderId: faker.string.uuid(),
      providerName: faker.helpers.arrayElement(providers),
      isEmailVerified: faker.datatype.boolean(),
      name: faker.person.fullName(),
      avatarUrl: faker.image.avatar(),
      accessToken: faker.string.alphanumeric(64),
      refreshToken: faker.datatype.boolean() ? faker.string.alphanumeric(64) : null,
      revokedAt: null,
      expiresAt: null,
    }
  })
  .relation('user', () => UserFactory)
  .build()
