import { environment } from '../../../environments/environment';

export function getImageUrl(path: string | undefined): string {
  if (!path) return 'https://placehold.co/64x64/e5e7eb/9ca3af?text=IMG';
  if (
    path.startsWith('http://') ||
    path.startsWith('https://') ||
    path.startsWith('blob:') ||
    path.startsWith('data:')
  ) {
    return path;
  }

  const [pathOnly, queryString] = path.split('?');
  const cleanPath = pathOnly.startsWith('/') ? pathOnly.substring(1) : pathOnly;

  const encodedPath = cleanPath
    .split('/')
    .map(segment => encodeURIComponent(segment))
    .join('/');

  const fullUrl = `${environment.apiUrl}/${encodedPath}`;
  return queryString ? `${fullUrl}?${queryString}` : fullUrl;
}

