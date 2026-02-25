import { Routes } from '@angular/router';
import { ReturnsPage } from './components/returns-page/returns-page';
import { ReturnsDetailsPage } from './components/returns-details-page/returns-details-page';
import { ReturnsTimelinePage } from './components/returns-timeline-page/returns-timeline-page';

export const RETURNS_ROUTES: Routes = [
  {
    path: '',
    component: ReturnsPage,
    children: [
      {
        path: ':return_id/details',
        component: ReturnsDetailsPage,
      },
      {
        path: ':return_id/timeline',
        component: ReturnsTimelinePage,
      },
    ],
  },
];
