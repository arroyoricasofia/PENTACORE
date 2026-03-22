import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-rewards-transactions-page',
  standalone: true,
  imports: [CommonModule, ButtonModule],
  templateUrl: './rewards-transactions-page.html',
  styleUrl: './rewards-transactions-page.scss',
})
export class RewardsTransactionsPage implements OnInit {
  private titleService = inject(Title);
  transactions = new Array(5).fill({
    type: 'Purchase',
    detail: '150 points used on 19 Dec 22:00',
    amount: '-700.00',
    status: 'Successful',
  });

  private router = inject(Router);

  navigateToPreviousPage() {
    this.router.navigate(['/account/rewards']);
  }

  ngOnInit() {
    this.titleService.setTitle('Rewards Transactions');
  }
}
