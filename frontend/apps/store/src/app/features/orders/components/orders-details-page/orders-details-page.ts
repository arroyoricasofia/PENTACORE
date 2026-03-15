import { Component, inject, OnInit } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-orders-details-page',
  imports: [CommonModule, ButtonModule],
  templateUrl: './orders-details-page.html',
  styleUrl: './orders-details-page.scss',
})
export class OrdersDetailsPage implements OnInit {
  private titleService = inject(Title);
  private location = inject(Location);
  mockOrder = {
    id: 'ORD-2026-001',
    product: {
      name: 'Oak Marine Laminated Plywood',
      price: 1968.0,
      image:
        'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTAJrXkTDDEAKw7WfBLGsR0PDAUYFY67kwstg&s',
      quantity: 10,
      attributes: [
        { label: 'Size', value: "4' x 8'" },
        { label: 'Faces', value: 'Double Faced' },
        { label: 'Thickness', value: '8 mm' },
        { label: 'Edging', value: 'With Edging' },
        { label: 'Edging Length', value: '10 feet' },
      ],
    },
    paymentMode: 'Credit/Debit Card',
    timeline: [
      { label: 'Placed on', value: '18 Dec 2025 20:43:32' },
      { label: 'Shipped on', value: '18 Dec 2025 22:05:38' },
      { label: 'Delivered on', value: '18 Dec 2025 23:25:09' },
      { label: 'Completed on', value: '29 Dec 2025 23:25:22' },
    ],
    customer: {
      name: 'JUAN, DELA CRUZ',
      email: 'ju***************@gmail.com',
      phone: '0987654321',
    },
    summary: {
      subtotal: 19680.0,
      total: 19680.0,
      method: 'Paid by Bank Transfer',
    },
  };

  onViewHistory() {
    alert('View Transaction History button is working!');
  }

  onBuyAgain() {
    alert('Buy Again button is working!');
  }

  navigateToPreviousPage() {
    this.location.back();
  }

  ngOnInit() {
    this.titleService.setTitle('Order Details');
  }
}
