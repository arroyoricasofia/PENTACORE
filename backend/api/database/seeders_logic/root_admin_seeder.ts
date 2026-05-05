import { BaseSeeder } from '@adonisjs/lucid/seeders'
import User from '#models/user'
import Role from '#models/role'
import env from '#start/env'
import { UserType } from '@pentacore/models'
import type { QueryClientContract, TransactionClientContract } from '@adonisjs/lucid/types/database'

function isTransactionClient(
  client: QueryClientContract | TransactionClientContract
): client is TransactionClientContract {
  return 'commit' in client
}

export default class RootAdminSeeder extends BaseSeeder {
  public async run(client?: QueryClientContract | TransactionClientContract) {
    const activeClient = client ?? this.client
    const rootEmail = env.get('ROOT_EMAIL')
    const rootPassword = env.get('ROOT_PASSWORD')

    if (!rootEmail || !rootPassword) {
      console.error('ROOT_EMAIL or ROOT_PASSWORD is not defined in the environment variables.')
      return
    }

    const adminRole = await Role.query({ client: activeClient })
      .where('roleName', 'system admin')
      .first()

    if (!adminRole) {
      console.error('Admin role does not exist. Please ensure roles are seeded first.')
      return
    }

    let rootUser = await User.query({ client: activeClient }).where('email', rootEmail).first()

    if (!rootUser) {
      rootUser = await User.create(
        {
          email: rootEmail,
          password: rootPassword,
          userType: UserType.ROOT,
          firstName: 'System',
          lastName: 'Administrator',
        },
        { client: activeClient }
      )
    }

    if (isTransactionClient(activeClient)) {
      await rootUser.useTransaction(activeClient).related('roles').sync([adminRole.id])
    } else {
      await rootUser.related('roles').sync([adminRole.id])
    }

    console.log('Root administrator seeded successfully!')
  }
}
