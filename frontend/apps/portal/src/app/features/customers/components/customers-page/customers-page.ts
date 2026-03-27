import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { AutoCompleteCompleteEvent, AutoCompleteModule } from 'primeng/autocomplete';
import { SelectButtonModule } from 'primeng/selectbutton';
import { ButtonModule } from 'primeng/button';
import { CreateCustomer } from '../create-customer/create-customer';
import { Router } from '@angular/router';

interface Customer {
  id: string;
  name: string;
  type: 'Registered' | 'Guest';
  email: string;
  lastOnline: string;
  orders: number;
  note?: string;
}

@Component({
  selector: 'app-customers-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    InputGroupModule,
    InputGroupAddonModule,
    AutoCompleteModule,
    SelectButtonModule,
    ButtonModule,
    CreateCustomer,
  ],
  templateUrl: './customers-page.html',
  styleUrl: './customers-page.scss',
})
export class CustomersPage implements OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Customers | Pentacore');
  }

  private router = inject(Router);

  showCreateDialog = false;

  customers: Customer[] = [
    {
      id: '10098765001',
      name: 'Juan Dela Cruz',
      type: 'Registered',
      email: 'delacruzjuan@email.com',
      lastOnline: 'December 30, 2025',
      orders: 1,
      note: 'Note by Employee A on January 06, 2026',
    },
    {
      id: '10098765002',
      name: 'Kim Dela Cruz',
      type: 'Registered',
      email: 'delacruzkimmy@email.com',
      lastOnline: 'December 30, 2025',
      orders: 1,
    },
    {
      id: '10098765003',
      name: 'Juan Dela Cruz',
      type: 'Guest',
      email: 'delacruzjuan@email.com',
      lastOnline: 'December 30, 2025',
      orders: 1,
      note: 'Note by Employee A on January 06, 2026',
    },
    {
      id: '10098765004',
      name: 'Kim Dela Cruz',
      type: 'Guest',
      email: 'delacruzkimmy@email.com',
      lastOnline: 'December 30, 2025',
      orders: 1,
    },
  ];

  filteredSuggestions: string[] = [];
  searchValue = '';
  selectedFilter = 'All';

  filterOptions = [
    { label: 'All', value: 'All' },
    { label: 'Registered', value: 'Registered' },
    { label: 'Guest', value: 'Guest' },
  ];

  get filteredCustomers(): Customer[] {
    return this.customers.filter(
      c =>
        (this.selectedFilter === 'All' || c.type === this.selectedFilter) &&
        (!this.searchValue || c.name.toLowerCase().includes(this.searchValue.toLowerCase()))
    );
  }

  onSearchComplete(event: AutoCompleteCompleteEvent) {
    this.filteredSuggestions = this.customers
      .map(c => c.name)
      .filter(name => name.toLowerCase().includes(event.query.toLowerCase()));
  }

  viewCustomer(customerId: string) {
    this.router.navigate(['customers', customerId]);
  }
}
