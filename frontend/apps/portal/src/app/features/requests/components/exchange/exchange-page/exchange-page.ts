import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { AutoCompleteCompleteEvent, AutoCompleteModule } from 'primeng/autocomplete';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { Router } from '@angular/router';
import {BrandThemeService} from '../../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-exchange-page',
  imports: [
    CommonModule,
    FormsModule,
    InputGroupModule,
    InputGroupAddonModule,
    AutoCompleteModule,
    TableModule,
    ButtonModule,
  ],
  templateUrl: './exchange-page.html',
  styleUrl: './exchange-page.scss',
})
export class ExchangePage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  ngOnInit(): void {
    this.titleService.setTitle(`Exchange | ${this.brandThemeService.companyName()}`);
  }

  private router = inject(Router);

  orders = [
    { id: 'ORD-2025-001', customer: 'Juan Dela Cruz', date: '', status: 'Accepted', isLink: false },
    {
      id: 'ORD-2025-002',
      customer: 'Pepito Dela Cruz',
      date: '',
      status: 'Completed',
      isLink: false,
    },
    { id: 'ORD-2025-003', customer: 'Juan Del Mundo', date: '', status: 'Accepted', isLink: false },
    { id: 'ORD-2025-004', customer: 'Juan Del Mundo', date: '', status: 'Rejected', isLink: true },
    { id: 'ORD-2025-005', customer: 'Juan Del Mundo', date: '', status: 'Rejected', isLink: false },
    { id: 'ORD-2025-006', customer: 'Juan Del Mundo', date: '', status: 'Rejected', isLink: false },
    { id: 'ORD-2025-007', customer: 'Juan Del Mundo', date: '', status: '', isLink: false },
  ];

  searchValue = '';
  filteredSuggestions: string[] = [];

  onSearchComplete(event: AutoCompleteCompleteEvent) {
    this.filteredSuggestions = this.orders
      .map(o => o.id)
      .filter(id => id.toLowerCase().includes(event.query.toLowerCase()));
  }

  onFilter() {
    alert('Filter menu opened!');
  }

  viewDetails(orderId: string) {
    this.router.navigate(['requests/exchange', orderId]);
  }

  onOrderClick(orderId: string) {
    this.router.navigate(['requests/exchange', orderId]);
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
