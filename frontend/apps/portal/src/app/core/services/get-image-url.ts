import { environment } from '../../../environments/environment';

export function getImageUrl(path: string | undefined): string {
  if (!path) return 'https://placehold.co/64x64/e5e7eb/9ca3af?text=IMG';
  if (path.startsWith('http://') || path.startsWith('https://')) return path;

  const cleanPath = path.startsWith('/') ? path.substring(1) : path;

  const encodedPath = cleanPath
    .split('/')
    .map(segment => encodeURIComponent(segment))
    .join('/');

  return `${environment.apiUrl}/${encodedPath}`;
}
