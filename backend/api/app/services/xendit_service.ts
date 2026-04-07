// app/services/xendit_service.ts
import { Xendit } from 'xendit-node'
import env from '#start/env'

const xenditClient = new Xendit({
  secretKey: env.get('XENDIT_SECRET_KEY'),
})

export default xenditClient
