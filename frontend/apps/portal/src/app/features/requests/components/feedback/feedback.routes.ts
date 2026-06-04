import { Routes } from '@angular/router';
import { FeedbackDetailsPage } from './feedback-details-page/feedback-details-page';

export const FEEDBACK_ROUTES: Routes = [
  {
    path: ':feedback_id',
    component: FeedbackDetailsPage,
  },
];
