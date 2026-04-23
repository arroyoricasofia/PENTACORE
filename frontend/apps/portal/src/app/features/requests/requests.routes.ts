import { Routes } from '@angular/router';
import { RequestsPage } from './components/requests-page/requests-page';
import { RefundsStore } from './store/refunds.store';

export const REQUESTS_ROUTES: Routes = [
  {
    path: '',
    providers: [RefundsStore],
    children: [
      {
        path: '',
        component: RequestsPage,
        children: [
          {
            path: 'refunds',
            loadComponent: () =>
              import('./components/refunds/refunds-page/refunds-page').then((m) => m.RefundsPage),
          },
          /*
          {
            path: 'exchange',
            loadComponent: () =>
              import('./components/exchange/exchange-page/exchange-page').then((m) => m.ExchangePage),
          },
          */
          {
            path: 'feedback',
            loadComponent: () =>
              import('./components/feedback/feedback-page/feedback-page').then((m) => m.FeedbackPage),
          },
          {
            path: '',
            redirectTo: 'refunds',
            pathMatch: 'full',
          },
        ],
      },
      {
        path: 'refunds/:request_id',
        loadComponent: () =>
          import('./components/shared/request-details-page/request-details-page').then(
            (m) => m.RequestDetailsPage
          ),
        data: { type: 'refunds' },
      },
      /*
      {
        path: 'exchange/:exchange_id',
        loadComponent: () =>
          import('./components/exchange/exchange-details-page/exchange-details-page').then(
            (m) => m.ExchangeDetailsPage
          ),
      },
      */
      {
        path: 'feedback/:feedback_id',
        loadComponent: () =>
          import('./components/feedback/feedback-details-page/feedback-details-page').then(
            (m) => m.FeedbackDetailsPage
          ),
      },
    ],
  },
];
