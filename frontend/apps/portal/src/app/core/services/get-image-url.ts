import {environment} from '../../../environments/environment';

export function getImageUrl(path: string | undefined): string {
  if (!path) return '';
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }

  const cleanPath = path.startsWith('/') ? path.substring(1) : path;

  return `${environment.apiUrl}/${cleanPath}`;
}
