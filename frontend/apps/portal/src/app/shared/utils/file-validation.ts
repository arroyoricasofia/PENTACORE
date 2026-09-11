/**
 * Allowed standard photo image extensions and helper functions for frontend file validation.
 * Excludes animated gifs, SVGs, and other technical or non-photo file formats.
 */
export const ALLOWED_IMAGE_EXTENSIONS = ['jpg', 'jpeg', 'png', 'webp'] as const;

export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export const ALLOWED_IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp';

/**
 * Checks if a given file is a standard photo image (JPEG, PNG, WEBP).
 * Disallows GIF, SVG, BMP, and non-photo formats.
 */
export function isImageFile(file: File): boolean {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  const isAllowedExt = (ALLOWED_IMAGE_EXTENSIONS as readonly string[]).includes(ext);

  if (file.type) {
    const isAllowedMime = (ALLOWED_IMAGE_MIME_TYPES as readonly string[]).includes(file.type);
    return isAllowedMime || isAllowedExt;
  }
  return isAllowedExt;
}
