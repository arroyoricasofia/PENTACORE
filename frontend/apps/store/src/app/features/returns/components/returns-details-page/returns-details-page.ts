import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { Title } from '@angular/platform-browser';

export interface RefundItem {
  id: string;
  productName: string;
  image: string;
  variant: string;
  quantity: number;
  refundAmount: number;
}

@Component({
  selector: 'app-returns-details-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './returns-details-page.html',
  styleUrl: './returns-details-page.scss',
})
export class ReturnsDetailsPage implements OnInit {
  private titleService = inject(Title);

  ngOnInit() {
    this.titleService.setTitle('Return Details');
  }

  requestId = 'REQ-2026-001';
  status: 'Ongoing' | 'Approved' | 'Rejected' | 'Cancelled' = 'Ongoing';
  submittedDate = 'January 1, 2026';
  orderId = 'ORD-2026-001';
  returnLocation = 'Bulacan Warehouse';
  returnAddress = 'San Jose Del Monte, Bulacan, Philippines';
  reason = 'Damaged upon Delivery';
  description = 'Item arrived damaged. cannot be use anymore.';
  images = ['assets/images/plywood.jpg'];
 
  items: RefundItem[] = [
    {
      id: 'i1',
      productName: 'Oak Marine Laminated Plywood',
      image: 'assets/images/plywood.jpg',
      variant: "4' x 8', 8mm, Double Faced, With Edging",
      quantity: 5,
      refundAmount: 5850,
    },
  ];
}
