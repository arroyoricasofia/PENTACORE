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
import { SupplierApiService } from '../../../../suppliers/services/supplier-api';
import { Supplier } from '@pentacore/models';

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
  private supplierApi = inject(SupplierApiService);

  searchQuery = '';
  searchSuggestions: string[] = [];

  suppliers: Supplier[] = [];
  filteredSuppliers: Supplier[] = [];

  ngOnInit(): void {
    this.loadSuppliers();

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

  loadSuppliers(): void {
    this.supplierApi.getAll().subscribe((suppliers: Supplier[]) => {
      this.suppliers = suppliers;
      this.filteredSuppliers = [...this.suppliers];
    });
  }

  onSearch(event: AutoCompleteCompleteEvent): void {
    const q = event.query.toLowerCase();
    const matches = new Set<string>();
    this.suppliers.forEach((s) => {
      if (s.name.toLowerCase().includes(q)) matches.add(s.name);
      if (s.email?.toLowerCase().includes(q)) matches.add(s.email);
      if (s.phoneNumber?.toLowerCase().includes(q)) matches.add(s.phoneNumber);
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
        s.email?.toLowerCase().includes(q) ||
        s.phoneNumber?.toLowerCase().includes(q),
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
