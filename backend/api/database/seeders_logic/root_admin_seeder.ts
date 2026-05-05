import { BaseSeeder } from '@adonisjs/lucid/seeders'
import User from '#models/user'
import env from '#start/env'
import { UserType } from '@pentacore/models'
import type { QueryClientContract, TransactionClientContract } from '@adonisjs/lucid/types/database'

export default class RootAdminSeeder extends BaseSeeder {
  public async run(client?: QueryClientContract | TransactionClientContract) {
    const activeClient = client ?? this.client
    const rootEmail = env.get('ROOT_EMAIL')
    const rootPassword = env.get('ROOT_PASSWORD')

    if (!rootEmail || !rootPassword) {
      console.error('ROOT_EMAIL or ROOT_PASSWORD is not defined in the environment variables.')
      return
    }

    let rootUser = await User.query({ client: activeClient }).where('email', rootEmail).first()

    if (!rootUser) {
      rootUser = await User.create(
        {
          email: rootEmail,
          password: rootPassword,
          userType: UserType.ROOT,
          firstName: 'Root',
          lastName: 'Administrator',
        },
        { client: activeClient }
      )
    }

    console.log('Root administrator seeded successfully!')
  }
}
