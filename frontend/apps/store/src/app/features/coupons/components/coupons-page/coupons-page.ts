import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Title } from '@angular/platform-browser';

@Component({
  selector: 'app-coupons-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './coupons-page.html',
  styleUrl: './coupons-page.scss',
})
export class CouponsPage implements OnInit {
  private titleService = inject(Title);
  activeCoupons = [
    { code: 'MARINE10', discount: '10% OFF', min: '4,000.00', date: 'Dec 31, 2026' },
    { code: 'MARINE20', discount: '20% OFF', min: '4,000.00', date: 'Dec 31, 2026' },
    { code: '100 OFF', discount: '100 OFF', min: '1,000.00', date: 'Dec 31, 2026' },
    { code: 'MARINE50', discount: '50% OFF', min: '4,000.00', date: 'Dec 31, 2026' },
    { code: '500 OFF', discount: '500 OFF', min: '4,000.00', date: 'Dec 31, 2026' },
  ];

  availableCoupons = [
    { code: 'MARINE30', discount: '30% OFF', min: '4,000.00', date: 'Dec 31, 2026', points: 50 },
    { code: '500 OFF', discount: '500 OFF', min: '5,000.00', date: 'Dec 31, 2026', points: 200 },
  ];

  onAction(msg: string) {
    alert(`⚠️ Coupon activated!\n\n${msg}`);
  }

  ngOnInit() {
    this.titleService.setTitle('Coupons');
  }
}
