import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';

interface ActiveUser {
  // add fields as needed when real data is available
  id: string;
  name: string;
}

interface UsageHistoryEntry {
  // add fields as needed when real data is available
  id: string;
  date: string;
  amount: number;
}

@Component({
  selector: 'app-coupons-details-page',
  imports: [CommonModule, ButtonModule, TableModule],
  templateUrl: './coupons-details-page.html',
  styleUrl: './coupons-details-page.scss',
})
export class CouponsDetailsPage implements OnInit {
  private titleService = inject(Title);

  private route = inject(ActivatedRoute);
  private router = inject(Router);

  couponId = '';

  coupon = {
    code: 'MARINE10',
    status: 'Active',
    totalRedemptions: 85,
    totalRedemptionsTrend: '12.4% vs previous period',
    totalSavings: 15400.75,
    totalSavingsTrend: '3.8% vs previous period',
    revenueGenerated: 15400.75,
    revenueGeneratedTrend: '8.2% vs previous period',
    couponType: 'Percentage Discount',
    discountValue: '10%',
    minimumPurchaseValue: 4000.0,
    pointsRequired: 100,
    category: 'Marine Laminated Plywood',
    product: 'Oak Marine Laminated Plywood',
    validity: '14 Days',
    visibility: 'Visible on Checkout',
  };

  activeUsers: ActiveUser[] = [];
  usageHistory: UsageHistoryEntry[] = [];

  ngOnInit(): void {
    this.titleService.setTitle('Coupon Details | Pentacore');
    this.couponId = this.route.snapshot.paramMap.get('coupon-id') ?? '';
  }

  goBack(): void {
    this.router.navigate(['/promotions/coupons']);
  }
}
