import { Routes } from '@angular/router';
import { ReturnsPage } from './components/returns-page/returns-page';
import { ReturnsDetailsPage } from './components/returns-details-page/returns-details-page';
import { ReturnsTimelinePage } from './components/returns-timeline-page/returns-timeline-page';
import {ReturnsContainerPage} from './components/returns-container-page/returns-container-page';

export const RETURNS_ROUTES: Routes = [
  {
    path: '',
    component: ReturnsPage,
  },
  {
    path: ':return_id',
    component: ReturnsContainerPage,
    children: [
      {
        path: '',
        redirectTo: 'details',
        pathMatch: 'full'
      },
      {
        path: 'details',
        component: ReturnsDetailsPage,
      },
      {
        path: 'timeline',
        component: ReturnsTimelinePage,
      },
    ]
  },
];
