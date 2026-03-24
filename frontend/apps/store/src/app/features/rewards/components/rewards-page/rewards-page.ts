import { Component, inject, OnInit } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { Router } from '@angular/router';

@Component({
  selector: 'app-rewards-page',
  standalone: true,
  imports: [],
  templateUrl: './rewards-page.html',
  styleUrl: './rewards-page.scss',
})
export class RewardsPage implements OnInit {
  private titleService = inject(Title);
  private router = inject(Router);

  navigateToHistory() {
    // Ensure this route is defined in your app.routes.ts
    this.router.navigate(['/rewards-transactions']);
  }

  ngOnInit() {
    this.titleService.setTitle('Rewards');
  }
}
