import { Routes } from '@angular/router';
import { PortalLayout } from './layouts/portal-layout/portal-layout';
import { TestPage } from './shared/components/test-page/test-page';
import { NotFound, ServerError, Unauthorized } from '@pentacore/ui';

export const routes: Routes = [
  {
    path: '',
    component: PortalLayout,
    // children: [
    //   // {
    //   //   path: '',
    //   //   //    loadChildren: () => import('./features/user/user.routes')
    //   //   //       .then(m => m.USER_ROUTES)
    //   // }
    // ]
  },
  {
    path: 'error',
    children: [
      {
        path: '404',
        component: NotFound,
      },
      {
        path: '500',
        component: ServerError,
      },
      {
        path: 'unauthorized',
        component: Unauthorized,
      },
    ],
  },
  {
    path: '**',
    redirectTo: '/error/404',
  },
  {
    path: 'test',
    component: TestPage, //remove in production
  },
];
