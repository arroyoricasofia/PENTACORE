import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { AutoCompleteModule, AutoCompleteCompleteEvent } from 'primeng/autocomplete';
import { TableModule } from 'primeng/table';
import { ActivatedRoute } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';

export interface Supplier {
  id: string;
  name: string;
  phone: string;
  email: string;
}

@Component({
  selector: 'app-suppliers-page',
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputGroupModule,
    InputGroupAddonModule,
    ToastModule,
    AutoCompleteModule,
    TableModule,
  ],
  providers: [MessageService],
  templateUrl: './suppliers-page.html',
  styleUrl: './suppliers-page.scss',
})
export class SuppliersPage implements OnInit {
  private router = inject(Router);
  private messageService = inject(MessageService);
  private route = inject(ActivatedRoute);

  searchQuery = '';
  searchSuggestions: string[] = [];

  suppliers: Supplier[] = [
    { id: '1', name: 'Acme Corp', phone: '555-123-4667', email: '' },
    { id: '2', name: 'Beta Supplies', phone: '555-987-4643', email: '' },
    { id: '3', name: 'Beta Lumber', phone: '555-987-4643', email: 'sales@betsupplies' },
    { id: '4', name: 'Gamma Traders', phone: '555-456-7890', email: 'sales@gammagoods' },
    { id: '5', name: 'Household Wood Industries', phone: '555-387-5806', email: 'sales@household' },
    { id: '6', name: 'MSCS Wood Corp.', phone: '555-819-4570', email: 'sales@mscs' },
  ];

  filteredSuppliers: Supplier[] = [];

  ngOnInit(): void {
    this.filteredSuppliers = [...this.suppliers];

    const toast = this.route.snapshot.queryParamMap.get('toast');
    if (toast) {
      const messages: Record<string, { severity: string; summary: string; detail: string }> = {
        created: {
          severity: 'success',
          summary: 'Supplier Created',
          detail: 'New supplier has been successfully added.',
        },
        updated: {
          severity: 'success',
          summary: 'Supplier Updated',
          detail: 'Supplier details have been successfully updated.',
        },
      };

      const msg = messages[toast];
      if (msg) {
        setTimeout(() => this.messageService.add({ ...msg, life: 4000 }));
      }
      this.router.navigate([], { replaceUrl: true });
    }
  }

  onSearch(event: AutoCompleteCompleteEvent): void {
    const q = event.query.toLowerCase();
    const matches = new Set<string>();
    this.suppliers.forEach((s) => {
      if (s.name.toLowerCase().includes(q)) matches.add(s.name);
      if (s.email.toLowerCase().includes(q)) matches.add(s.email);
      if (s.phone.toLowerCase().includes(q)) matches.add(s.phone);
    });
    this.searchSuggestions = Array.from(matches);
    this.searchQuery = event.query;
    this.applyFilters();
  }

  applyFilters(): void {
    const q = (typeof this.searchQuery === 'string' ? this.searchQuery : '').toLowerCase();
    if (!q.trim()) {
      this.filteredSuppliers = [...this.suppliers];
      return;
    }
    this.filteredSuppliers = this.suppliers.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.email.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q),
    );
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.filteredSuppliers = [...this.suppliers];
  }

  onCreateNewSource(): void {
    this.router.navigate(['/receiving/suppliers/create']);
  }

  onEditSupplier(supplier: Supplier): void {
    this.router.navigate(['/receiving/suppliers/create'], {
      queryParams: { id: supplier.id, mode: 'edit' },
    });
  }

  navigateToReceive(): void {
    this.router.navigate(['/receiving']);
  }
}
