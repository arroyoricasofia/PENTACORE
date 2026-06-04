import {
  Component,
  EventEmitter,
  Input,
  Output,
  inject,
  OnInit,
  ChangeDetectorRef,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule, TableLazyLoadEvent } from 'primeng/table';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { GuestCustomersApiService } from '../../services/guest-customers-api';
import { GuestCustomerIndexResponse } from '@pentacore/models';
import { MessageModule } from 'primeng/message';
import { debounceTime, distinctUntilChanged, Subject } from 'rxjs';

@Component({
  selector: 'app-search-guest-customer-modal',
  standalone: true,
  imports: [
    CommonModule,
    DialogModule,
    ButtonModule,
    InputTextModule,
    TableModule,
    IconFieldModule,
    InputIconModule,
    MessageModule,
  ],
  templateUrl: './search-guest-customer-modal.html',
  styleUrl: './search-guest-customer-modal.scss',
})
export class SearchGuestCustomerModal implements OnInit {
  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() customerSelected = new EventEmitter<GuestCustomerIndexResponse>();
  @Output() createNew = new EventEmitter<void>();

  private guestApi = inject(GuestCustomersApiService);
  private cdr = inject(ChangeDetectorRef);

  customers: GuestCustomerIndexResponse[] = [];
  loading = false;
  searchQuery = '';
  errorMessage = signal<string | null>(null);

  totalRecords = 0;
  page = 1;
  pageSize = 10;

  private hasLoaded = false;
  private searchSubject = new Subject<string>();

  ngOnInit(): void {
    this.searchSubject.pipe(debounceTime(400), distinctUntilChanged()).subscribe(() => {
      this.page = 1;
      this.loadCustomers();
    });
  }

  onDialogShow(): void {
    this.searchQuery = '';
    this.page = 1;
    this.pageSize = 10;
    this.hasLoaded = false;
    this.errorMessage.set(null);

    this.loadCustomers();
  }

  onDialogHide(): void {
    this.visibleChange.emit(false);
  }

  loadCustomers() {
    this.loading = true;
    this.errorMessage.set(null);
    this.guestApi
      .getAll({
        query: this.searchQuery || undefined,
        page: this.page,
        pageSize: this.pageSize,
      })
      .subscribe({
        next: res => {
          this.customers = res.guestCustomers;
          this.totalRecords = res.meta.total;
          this.loading = false;
          this.hasLoaded = true;
          this.cdr.detectChanges();
        },
        error: err => {
          console.error('[SearchGuestCustomerModal] error loading customers:', err);
          this.errorMessage.set(
            err.error?.message || err.message || 'Failed to load customers. Please try again.'
          );
          this.loading = false;
          this.cdr.detectChanges();
        },
      });
  }

  onLazyLoad(event: TableLazyLoadEvent) {
    const first = event.first ?? 0;
    const rows = event.rows ?? 10;
    const newPage = Math.floor(first / rows) + 1;
    const newPageSize = rows;

    if (!this.hasLoaded) return;

    if (this.page !== newPage || this.pageSize !== newPageSize) {
      this.page = newPage;
      this.pageSize = newPageSize;
      this.loadCustomers();
    }
  }

  onSearch(event: Event) {
    const target = event.target as HTMLInputElement;
    this.searchQuery = target.value;
    this.errorMessage.set(null);
    this.searchSubject.next(this.searchQuery);
  }

  selectCustomer(customer: GuestCustomerIndexResponse): void {
    if (!customer) return;
    this.customerSelected.emit(customer);
    this.close();
  }

  onCreateNew() {
    this.createNew.emit();
    this.close();
  }

  addCreatedCustomer(customer: GuestCustomerIndexResponse) {
    if (!customer) return;
    this.customers = [customer, ...this.customers];
    this.totalRecords++;
  }

  close(): void {
    this.visibleChange.emit(false);
  }
}
