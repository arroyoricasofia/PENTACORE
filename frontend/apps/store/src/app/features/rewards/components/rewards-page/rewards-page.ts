import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-rewards-page',
  standalone: true,
  imports: [],
  templateUrl: './rewards-page.html',
  styleUrl: './rewards-page.scss',
})
export class RewardsPage {
  private router = inject(Router);

  navigateToHistory() {
    // Ensure this route is defined in your app.routes.ts
    this.router.navigate(['/rewards-transactions']);
  }
}
