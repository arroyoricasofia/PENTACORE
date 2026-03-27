import axios from 'axios'
import 'dotenv/config'

async function debugFacebook() {
  const pageId = process.env.FACEBOOK_PAGE_ID || 'MISSING'
  const token = process.env.FACEBOOK_PAGE_ACCESS_TOKEN || 'MISSING'

  console.log('--- Facebook Connectivity Debug ---')
  console.log('PAGE_ID:', pageId)
  console.log('TOKEN_EXISTS:', token !== 'MISSING')

  if (token === 'MISSING') {
    console.error('ERROR: FACEBOOK_PAGE_ACCESS_TOKEN is not in your .env file')
    return
  }

  try {
    console.log('\n1. Testing Token with /me endpoint...')
    const meResponse = await axios.get(`https://graph.facebook.com/v19.0/me`, {
      params: { access_token: token },
    })
    console.log(
      'SUCCESS: Token is valid for:',
      meResponse.data.name,
      '(' + meResponse.data.id + ')'
    )

    console.log('\n2. Checking Page Webhook Subscriptions...')
    const subsResponse = await axios.get(`https://graph.facebook.com/v19.0/me/subscribed_apps`, {
      params: { access_token: token },
    })
    console.log('Subscribed Apps:', JSON.stringify(subsResponse.data, null, 2))

    if (subsResponse.data.data.length === 0) {
      console.warn(
        'WARNING: This page is NOT subscribed to any apps. Messages will NOT be sent to your webhook.'
      )
      console.log(
        'Try running: npx ace facebook:subscribe (if you implemented it) or manually subscribe in FB dev portal.'
      )
    }
  } catch (error: any) {
    console.error('ERROR: Facebook API call failed!')
    console.error('Details:', error.response?.data || error.message)
  }
}

debugFacebook()
