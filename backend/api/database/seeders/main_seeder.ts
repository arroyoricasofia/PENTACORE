import { BaseSeeder } from '@adonisjs/lucid/seeders'
import Role from '#models/role'
import { UserFactory } from '#database/factories/user_factory'
import { PaymentApprovalFactory } from '#database/factories/payment_approval_factory'
import PaymentApprovalHistory from '#models/payment_approval_history'
import Country from '#models/country'
import User from '#models/user'
import Warehouse from '#models/warehouse'
import { DateTime } from 'luxon'
import { randomUUID } from 'node:crypto'
import RootAdminSeeder from '../seeders_logic/root_admin_seeder.ts'
import CategorySeeder from '../seeders_logic/category_seeder.ts'
import EdgebandSeeder from '../seeders_logic/edgeband_seeder.ts'
import BoardSeeder from '../seeders_logic/board_seeder.ts'
import WarehouseSeeder from '../seeders_logic/warehouse_seeder.ts'
import RolePermissionSeeder from '../seeders_logic/role_permission_seeder.ts'
import SalesDataSeeder from '../seeders_logic/sales_data_seeder.ts'
import BrandSettingSeeder from '../seeders_logic/brand_setting_seeder.ts'
import ShippingZoneSeeder from '../seeders_logic/shipping_zone_seeder.ts'
import usersData from '../data/users.json' with { type: 'json' }
import UserRole from '#models/user_role'
import { PaymentChannel, PaymentDestination, UserType, WarehouseScope } from '@pentacore/models'

export default class MainSeeder extends BaseSeeder {
  async run() {
    // -------------------------------------------------------
    // 1. Geography (must run first — warehouses need countryId)
    // -------------------------------------------------------
    await Country.updateOrCreate(
      { countryCode: 'PH' },
      {
        countryCode: 'PH',
        name: 'Philippines',
        officialName: 'Republic of the Philippines',
        phonePrefix: '+63',
        currency: 'PHP',
      }
    )

    // -------------------------------------------------------
    // 2. Master Data & Brand Settings Seeders
    // -------------------------------------------------------
    await new BrandSettingSeeder(this.client).run()
    await new CategorySeeder(this.client).run()
    await new WarehouseSeeder(this.client).run()
    await new ShippingZoneSeeder(this.client).run()
    await new BoardSeeder(this.client).run()
    await new EdgebandSeeder(this.client).run()

    // -------------------------------------------------------
    // 2. Roles & Permissions (JSON-driven)
    // -------------------------------------------------------
    await new RolePermissionSeeder(this.client).run()
    const roles = await Role.all()

    // -------------------------------------------------------
    // 3. Users + Root
    // -------------------------------------------------------
    await new RootAdminSeeder(this.client).run(this.client)
    // Seed Fixed Staff from JSON
    for (const u of usersData) {
      const user = await User.updateOrCreate(
        { email: u.email },
        {
          email: u.email,
          firstName: u.firstName,
          lastName: u.lastName,
          password: 'password123',
          userType: UserType.EMPLOYEE,
          isActive: true,
          isEmailVerified: true,
          emailVerifiedAt: DateTime.now(),
          warehouseScope: u.warehouseScope === 'all' ? WarehouseScope.ALL : WarehouseScope.SPECIFIC,
        }
      )

      const role = roles.find((r) => r.roleName === u.role)
      if (role) {
        await UserRole.query().where('userId', user.id).whereNull('expiresAt').delete()
        await UserRole.create({
          userId: user.id,
          roleId: role.id,
          assignedBy: null,
          startsAt: DateTime.utc(),
          expiresAt: null,
        })
      }

      if (u.warehouseScope && u.warehouseScope !== 'all') {
        const wh = await Warehouse.findBy('name', u.warehouseScope)
        if (wh) {
          await user.related('warehouses').sync([wh.id])
        }
      }
    }

    // Seed Static Test Customer for Store Testing
    const testCustomer = await User.updateOrCreate(
      { email: 'customer@pentacore.com' },
      {
        email: 'customer@pentacore.com',
        firstName: 'Test',
        lastName: 'Customer',
        password: 'password123',
        userType: UserType.CUSTOMER,
        isActive: true,
        isEmailVerified: true,
        emailVerifiedAt: DateTime.now(),
      }
    )

    const customerUsers = await UserFactory.apply('customer').createMany(14)
    customerUsers.unshift(testCustomer)
    const channels = [
      PaymentChannel.DIRECT_BANK,
      PaymentChannel.INSTAPAY,
      PaymentChannel.PESONET,
      PaymentChannel.CHEQUE,
      PaymentChannel.DIRECT_BANK,
    ]
    const destinations = [
      PaymentDestination.BPI,
      PaymentDestination.BDO,
      PaymentDestination.BPI,
      PaymentDestination.BDO,
      PaymentDestination.BPI,
    ]

    for (let i = 0; i < 5; i++) {
      const customer = customerUsers[i % customerUsers.length]
      const topupRef = `topup-${randomUUID()}`
      const approval = await PaymentApprovalFactory.apply('pending_wallet_cash_in')
        .merge({
          targetId: topupRef,
          requestedByUserId: customer.id,
          channel: channels[i % channels.length],
          destination: destinations[i % destinations.length],
          amount: (i + 1) * 500, // 500, 1000, 1500...
          paymentMethod: 'DIRECT_BANK',
          source: 'wallet_cash_in',
        })
        .create()

      await PaymentApprovalHistory.create({
        approvalId: approval.id,
        status: approval.status,
      })
    }

    // -------------------------------------------------------
    // 5. Sales / Order History (mock data for analytics)
    // -------------------------------------------------------
    await new SalesDataSeeder(this.client).run()

    console.log('Database seeded successfully!')
  }
}
