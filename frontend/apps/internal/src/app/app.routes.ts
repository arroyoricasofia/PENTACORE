import { Routes } from '@angular/router';
import { LoginPage } from './features/auth/components/login-page/login-page';
import { TestPage } from './shared/components/test-page/test-page';
import { NotFound, ServerError } from '@pentacore/ui';
import { InternalLayout } from './layouts/internal-layout/internal-layout';


export const routes: Routes = [
  {
    path: '',
    component: InternalLayout,
    // children: [
    //   {
    //     path: '',
    //     //    loadChildren: () => import('./features/user/user.routes')
    //     //       .then(m => m.USER_ROUTES)
    //   }
    // ]
  },
  {
    path: '',
    children: [
      {
        path: 'login',
        component: LoginPage
      }
    ]},
  {
    path: 'error',
    children: [
      {
        path: '404',
        component: NotFound
      },
      {
        path: '500',
        component: ServerError
      },
    ]
  },
  {
    path: '**',
    redirectTo: '/error/404'
  },
  {
    path: 'test',
    component: TestPage //remove in production
  },
];
