import {environment} from '../../../environments/environment';

export function getImageUrl(path: string | undefined | null): string {
  if (!path) return 'assets/images/placeholder.png';
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }

  if (path.startsWith('assets/')) {
    return path;
  }

  const cleanPath = path.startsWith('/') ? path.substring(1) : path;

  return `${environment.apiUrl}/${cleanPath}`;
}
