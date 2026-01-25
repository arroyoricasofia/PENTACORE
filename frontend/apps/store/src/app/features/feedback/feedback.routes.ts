import { Routes } from '@angular/router';
import { FeedbackPage } from './components/feedback-page/feedback-page';

export const FEEDBACK_ROUTES: Routes = [
  {
    path: '',
    component: FeedbackPage,
    children: [
    ],
  },
];
