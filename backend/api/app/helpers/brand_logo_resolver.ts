import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import BrandSetting from '#models/brand_setting'
import logger from '@adonisjs/core/services/logger'

let cachedDefaultLogoDataUri: string | null = null

/**
 * Synchronously finds and encodes the default Pentacore brand icon into a base64 Data URI.
 * Works seamlessly in both local monorepo development and containerized production environments.
 */
export function getDefaultBrandLogoDataUri(): string {
  if (cachedDefaultLogoDataUri !== null) {
    return cachedDefaultLogoDataUri
  }

  const cwd = process.cwd()
  const candidatePaths = [
    // 1. Production Docker runner container paths
    join(cwd, 'uploads/brand/pentacore-icon-blue-3x.png'),
    join(cwd, '../uploads/brand/pentacore-icon-blue-3x.png'),
    join(cwd, 'seed-uploads/brand/pentacore-icon-blue-3x.png'),
    join(cwd, '../seed-uploads/brand/pentacore-icon-blue-3x.png'),
    join(cwd, 'public/uploads/brand/pentacore-icon-blue-3x.png'),
    join(cwd, '../public/uploads/brand/pentacore-icon-blue-3x.png'),
    join(cwd, 'public/pentacore-icon-blue-3x.png'),
    join(cwd, '../public/pentacore-icon-blue-3x.png'),

    // 2. Monorepo development paths (when running from backend/api or workspace root)
    join(cwd, 'frontend/apps/store/public/pentacore-icon-blue-3x.png'),
    join(cwd, '../frontend/apps/store/public/pentacore-icon-blue-3x.png'),
    join(cwd, '../../frontend/apps/store/public/pentacore-icon-blue-3x.png'),
    join(cwd, '../../../frontend/apps/store/public/pentacore-icon-blue-3x.png'),

    // 3. Absolute filesystem fallback resolution
    resolve(cwd, 'backend/api/uploads/brand/pentacore-icon-blue-3x.png'),
    resolve(cwd, '../backend/api/uploads/brand/pentacore-icon-blue-3x.png'),
    resolve(cwd, '../../backend/api/uploads/brand/pentacore-icon-blue-3x.png'),
  ]

  const resolved = candidatePaths.find((path) => existsSync(path))
  if (resolved) {
    try {
      const buffer = readFileSync(resolved)
      cachedDefaultLogoDataUri = `data:image/png;base64,${buffer.toString('base64')}`
      return cachedDefaultLogoDataUri
    } catch {
      // Continue to fallback
    }
  }

  cachedDefaultLogoDataUri = ''
  return cachedDefaultLogoDataUri
}

/**
 * Asynchronously resolves the brand logo (custom store logo from BrandSetting or default logo)
 * as a base64 Data URI ready for embedding into Puppeteer PDF HTML.
 */
export async function resolveBrandLogoDataUri(overrideUri?: string | null): Promise<string> {
  if (overrideUri && overrideUri.trim().length > 0) {
    if (overrideUri.startsWith('data:image/')) {
      return overrideUri
    }
    const resolvedFromOverride = tryResolveLocalPathToBase64(overrideUri)
    if (resolvedFromOverride) return resolvedFromOverride
  }

  try {
    const setting =
      (await BrandSetting.findBy('key', 'store_logo')) ||
      (await BrandSetting.findBy('key', 'logo')) ||
      (await BrandSetting.findBy('key', 'portal_logo'))

    if (setting?.value) {
      const val = setting.value as any
      const rawUrl: string | undefined =
        typeof val === 'string' ? val : val.url || val.path || val.src

      if (rawUrl) {
        if (rawUrl.startsWith('data:image/')) {
          return rawUrl
        }

        // If it's a remote URL (S3, MinIO, CDN, HTTP)
        if (rawUrl.startsWith('http://') || rawUrl.startsWith('https://')) {
          try {
            const res = await fetch(rawUrl)
            if (res.ok) {
              const arrayBuffer = await res.arrayBuffer()
              const contentType = res.headers.get('content-type') || 'image/png'
              return `data:${contentType};base64,${Buffer.from(arrayBuffer).toString('base64')}`
            }
          } catch (err) {
            logger.warn('Failed to fetch remote brand logo from %s: %O', rawUrl, err)
          }
        }

        // If it's a relative path on disk (e.g. /uploads/brand/...)
        const fromLocal = tryResolveLocalPathToBase64(rawUrl)
        if (fromLocal) return fromLocal
      }
    }
  } catch (err) {
    logger.warn('Error resolving BrandSetting for PDF logo: %O', err)
  }

  return getDefaultBrandLogoDataUri()
}

/**
 * Helper to convert relative or absolute filesystem paths to a base64 data URI
 */
function tryResolveLocalPathToBase64(rawPath: string): string | null {
  const cleanPath = rawPath.startsWith('/') ? rawPath.slice(1) : rawPath
  const cwd = process.cwd()
  const candidates = [
    cleanPath,
    join(cwd, cleanPath),
    join(cwd, 'public', cleanPath),
    join(cwd, 'uploads', cleanPath.replace(/^uploads\//, '')),
    join(cwd, '../uploads', cleanPath.replace(/^uploads\//, '')),
    join(cwd, 'seed-uploads', cleanPath.replace(/^uploads\//, '')),
    join(cwd, '../seed-uploads', cleanPath.replace(/^uploads\//, '')),
    join(cwd, '..', cleanPath),
    join(cwd, '..', '..', cleanPath),
  ]

  const found = candidates.find((c) => existsSync(c))
  if (found) {
    try {
      const ext = found.endsWith('.svg')
        ? 'image/svg+xml'
        : found.endsWith('.jpg') || found.endsWith('.jpeg')
          ? 'image/jpeg'
          : 'image/png'
      const buf = readFileSync(found)
      return `data:${ext};base64,${buf.toString('base64')}`
    } catch {
      return null
    }
  }

  return null
}
