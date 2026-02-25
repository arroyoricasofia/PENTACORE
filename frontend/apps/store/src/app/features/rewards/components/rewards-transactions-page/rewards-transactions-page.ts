import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';

@Component({
  selector: 'app-rewards-transactions-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './rewards-transactions-page.html',
  styleUrl: './rewards-transactions-page.scss',
})
export class RewardsTransactionsPage {
  // Data structure to match the wireframe
  transactions = [
    {
      type: 'Purchase',
      detail: '150 points used on 19 Dec 22:00',
      amount: '-700.00',
      status: 'Successful',
    },
    {
      type: 'Purchase',
      detail: '150 points used on 19 Dec 22:00',
      amount: '-700.00',
      status: 'Successful',
    },
    {
      type: 'Purchase',
      detail: '150 points used on 19 Dec 22:00',
      amount: '-700.00',
      status: 'Successful',
    },
    {
      type: 'Purchase',
      detail: '150 points used on 19 Dec 22:00',
      amount: '-700.00',
      status: 'Successful',
    },
    {
      type: 'Purchase',
      detail: '150 points used on 19 Dec 22:00',
      amount: '-700.00',
      status: 'Successful',
    },
  ];

  private router = inject(Router);

  goBack() {
    this.router.navigate(['/rewards']);
  }
}
