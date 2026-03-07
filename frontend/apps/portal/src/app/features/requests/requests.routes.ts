import { Routes } from '@angular/router';
import { RequestsPage } from './components/requests-page/requests-page';

export const REQUESTS_ROUTES: Routes = [
  {
    path: '',
    component: RequestsPage,
    children: [
      {
        path: '',
        redirectTo: 'refunds',
        pathMatch: 'full',
      },
      {
        path: 'refunds',
        pathMatch: 'full',
        loadChildren: () =>
          import('./components/refunds/refunds-page/refunds-page').then((m) => m.RefundsPage),
      },
      {
        path: 'exchange',
        pathMatch: 'full',
        loadChildren: () =>
          import('./components/exchange/exchange-page/exchange-page').then((m) => m.ExchangePage),
      },
      {
        path: 'feedback',
        pathMatch: 'full',
        loadChildren: () =>
          import('./components/feedback/feedback-page/feedback-page').then((m) => m.FeedbackPage),
      },
    ],
  },
  {
    path: 'refunds',
    loadChildren: () =>
    import('./components/refunds/refunds.routes').then((m) => m.REFUNDS_ROUTES),
  },
  {
    path: 'exchange',
    loadChildren: () =>
    import('./components/exchange/exchange.routes').then((m) => m.EXCHANGE_ROUTES),
  },
  {
    path: 'feedback',
    pathMatch: 'full',
    loadChildren: () =>
      import('./components/feedback/feedback.routes').then((m) => m.FEEDBACK_ROUTES),
  },
];
