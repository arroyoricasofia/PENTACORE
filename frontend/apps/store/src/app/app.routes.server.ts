import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  { path: 'terms', renderMode: RenderMode.Prerender },
  { path: 'privacy', renderMode: RenderMode.Prerender },
  { path: 'error/500', renderMode: RenderMode.Prerender },
  { path: 'error/unauthorized', renderMode: RenderMode.Prerender },
  { path: '**', renderMode: RenderMode.Server },
];
