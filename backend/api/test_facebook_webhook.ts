import axios from 'axios'

async function testWebhook() {
  const payload = {
    object: 'page',
    entry: [
      {
        id: 'PAGE_ID_123',
        time: Date.now(),
        messaging: [
          {
            sender: { id: 'TEST_SENDER_ID' },
            recipient: { id: 'TEST_PAGE_ID' },
            timestamp: Date.now(),
            message: {
              mid: 'mid.' + Math.random().toString(36).substring(7),
              text: 'Hello from local test script!',
            },
          },
        ],
      },
    ],
  }

  try {
    console.log('Sending test webhook to http://localhost:3333/webhooks/facebook...')
    const response = await axios.post('http://localhost:3333/webhooks/facebook', payload)
    console.log('Response:', response.status, response.data)
  } catch (error: any) {
    console.error(
      'Error sending webhook:',
      error.response?.status,
      error.response?.data || error.message
    )
  }
}

testWebhook()
