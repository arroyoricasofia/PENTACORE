import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { AutoCompleteCompleteEvent, AutoCompleteModule } from 'primeng/autocomplete';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

@Component({
  selector: 'app-refunds-page',
  standalone: true,
  imports: [
    CommonModule,
    InputGroupModule,
    InputGroupAddonModule,
    AutoCompleteModule,
    TableModule,
    ButtonModule,
    FormsModule,
  ],
  templateUrl: './refunds-page.html',
  styleUrl: './refunds-page.scss',
})
export class RefundsPage implements OnInit {
  private titleService = inject(Title);

  private router = inject(Router);
  private route = inject(ActivatedRoute);

  requests = [
    {
      orderNumber: 'ORD-2025-001',
      customerName: 'Juan Dela Cruz',
      type: 'Full Refund',
      dateSubmitted: '',
      status: 'Accepted',
      isLink: false,
    },
    {
      orderNumber: 'ORD-2025-002',
      customerName: 'Pepito Dela Cruz',
      type: 'Partial Refund',
      dateSubmitted: '',
      status: 'Completed',
      isLink: false,
    },
    {
      orderNumber: 'ORD-2025-003',
      customerName: 'Juan Del Mundo',
      type: 'Full Refund',
      dateSubmitted: '',
      status: 'Accepted',
      isLink: false,
    },
    {
      orderNumber: 'ORD-2025-004',
      customerName: 'Juan Del Mundo',
      type: 'Partial Refund',
      dateSubmitted: '',
      status: 'Rejected',
      isLink: true,
    },
    {
      orderNumber: 'ORD-2025-005',
      customerName: 'Juan Del Mundo',
      type: 'Partial Refund',
      dateSubmitted: '',
      status: 'Rejected',
      isLink: false,
    },
    {
      orderNumber: 'ORD-2025-006',
      customerName: 'Juan Del Mundo',
      type: 'Partial Refund',
      dateSubmitted: '',
      status: 'Rejected',
      isLink: false,
    },
    {
      orderNumber: 'ORD-2025-007',
      customerName: 'Juan Del Mundo',
      type: 'Full Refund',
      dateSubmitted: '',
      status: '',
      isLink: false,
    },
  ];

  ngOnInit() {
    this.titleService.setTitle('Refunds | Pentacore');
    this.route.snapshot.paramMap.get('request_id');
  }

  searchValue = '';
  filteredSuggestions: string[] = [];

  onSearchComplete(event: AutoCompleteCompleteEvent) {
    this.filteredSuggestions = this.requests
      .map(r => r.orderNumber)
      .filter(o => o.toLowerCase().includes(event.query.toLowerCase()));
  }

  onFilter() {
    alert('Filter panel opening...');
  }

  viewDetails(requestId: string) {
    this.router.navigate(['requests/refunds', requestId]);
  }

  getTypeClass(type: string): string {
    switch (type) {
      case 'Partial Refund':
        return 'badge-partial';
      case 'Full Refund':
        return 'badge-full';
      default:
        return '';
    }
  }

  getStatusClass(status: string): string {
    switch (status) {
      case 'Accepted':
        return 'badge-accepted';
      case 'Completed':
        return 'badge-completed';
      case 'Rejected':
        return 'badge-rejected';
      default:
        return '';
    }
  }
}
