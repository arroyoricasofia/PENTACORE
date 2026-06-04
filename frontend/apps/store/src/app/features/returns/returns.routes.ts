import { Routes } from '@angular/router';
import { ReturnsPage } from './components/returns-page/returns-page';
import { ReturnsDetailsPage } from './components/returns-details-page/returns-details-page';
import { ReturnsTimelinePage } from './components/returns-timeline-page/returns-timeline-page';
import { ReturnsContainerPage } from './components/returns-container-page/returns-container-page';
import { authGuard } from '../../core/guards/auth.guard';

export const RETURNS_ROUTES: Routes = [
  {
    path: '',
    component: ReturnsPage,
    canActivate: [authGuard],
  },
  {
    path: ':return_id',
    component: ReturnsContainerPage,
    canActivate: [authGuard],
    children: [
      {
        path: '',
        redirectTo: 'details',
        pathMatch: 'full',
      },
      {
        path: 'details',
        component: ReturnsDetailsPage,
      },
      {
        path: 'timeline',
        component: ReturnsTimelinePage,
      },
    ],
  },
];
