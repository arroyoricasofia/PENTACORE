import { defineConfig } from '@adonisjs/cors'
import app from '@adonisjs/core/services/app'

/**
 * Configuration options to tweak the CORS policy. The following
 * options are documented on the official documentation website.
 *
 * https://docs.adonisjs.com/guides/security/cors
 */

const corsConfig = defineConfig({
  enabled: process.env.NODE_ENV !== 'test',
  origin: app.inDev
    ? true
    : [
        'https://pentacore.app',
        'https://www.pentacore.app',
        'https://api.pentacore.app',
        'https://portal.pentacore.app',
        'https://internal.pentacore.app',
      ],
  methods: ['GET', 'HEAD', 'POST', 'PUT', 'DELETE', 'PATCH'],
  headers: true,
  exposeHeaders: [],
  credentials: true,
  maxAge: 90,
})

export default corsConfig
