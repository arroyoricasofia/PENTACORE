import { defineConfig } from '@adonisjs/cors'
import env from '#start/env'

/**
 * Configuration options to tweak the CORS policy. The following
 * options are documented on the official documentation website.
 *
 * https://docs.adonisjs.com/guides/security/cors
 */

const isProd = env.get('NODE_ENV') === 'production'

const corsConfig = defineConfig({
  enabled: true,
  origin: isProd
    ? [
        'https://pentacore.app',
        'https://www.pentacore.app',
        'https://api.pentacore.app',
        'https://portal.pentacore.app',
        'https://internal.pentacore.app',
      ]
    : true,
  methods: ['GET', 'HEAD', 'POST', 'PUT', 'DELETE', 'PATCH'],
  headers: true,
  exposeHeaders: [],
  credentials: true,
  maxAge: 90,
})

export default corsConfig
