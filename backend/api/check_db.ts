import db from '@adonisjs/lucid/services/db'

async function checkOrders() {
  try {
    const ordersCount = await db.from('customer_orders').count('* as total')
    const statusCount = await db.from('order_status_histories').count('* as total')
    const lastOrders = await db.from('customer_orders').orderBy('created_at', 'desc').limit(5)

    console.log('Total Orders:', ordersCount[0].total)
    console.log('Total Status Histories:', statusCount[0].total)
    console.log('Last 5 Orders:', JSON.stringify(lastOrders, null, 2))
  } catch (error) {
    console.error('Error checking orders:', error)
  } finally {
    process.exit()
  }
}

checkOrders()
