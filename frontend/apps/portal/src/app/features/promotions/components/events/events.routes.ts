import { Routes } from '@angular/router';
import { EventsLayout } from './events-layout/events-layout';
import { EventsOngoingPage } from './events-ongoing-page/events-ongoing-page';
import { EventsUpcomingPage } from './events-upcoming-page/events-upcoming-page';
import { EventsHistoryPage } from './events-history-page/events-history-page';

export const EVENT_ROUTES: Routes = [
  {
    path: '',
    component: EventsLayout, //for tabs
    children: [
      {
        path: 'ongoing',
        component: EventsOngoingPage,
      },
      {
        path: 'upcoming',
        component: EventsUpcomingPage,
      },
      {
        path: 'history',
        component: EventsHistoryPage,
      },
      {
        path: '',
        redirectTo: 'ongoing',
        pathMatch: 'full',
      },
    ],
  },
];
