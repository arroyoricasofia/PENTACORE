import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageModule } from 'primeng/message';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { TextareaModule } from 'primeng/textarea';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { CustomersApiService } from '../../services/customers-api';
import { CustomerOrdersApiService } from '../../../orders/services/customer-orders-api';
import { CustomerDiscountsApiService } from '../../services/customer-discounts-api';
import { CustomerNotesApiService } from '../../services/customer-notes-api';
import {
  CustomerOrder,
  CustomerSocial,
  SocialPlatform,
  User,
  UserType,
  PermissionAction,
} from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { forkJoin } from 'rxjs';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

export interface MappedCustomerDetail {
  id: string;
  name: string;
  type: string;
  companyName: string;
  email: string | null;
  lastOnline: string;
  isInactive: boolean;
  inactivityReason: string | null;
  lastOrderAt: string;
  registeredAt: string;
  facebook: string;
  linkedin: string;
  website: string;
  discount: number;
  note: string;
  noteUpdatedBy: string | null;
  noteUpdatedAt: string | null;
  noteAuthorName: string | null;
  orders: {
    id: string;
    trackingId: string;
    orderDate: string;
    total: number;
    status: string;
  }[];
}

@Component({
  selector: 'app-customer-details-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    TableModule,
    MessageModule,
    InputTextModule,
    InputNumberModule,
    TextareaModule,
    ToastModule,
  ],
  providers: [DatePipe, MessageService],
  templateUrl: './customer-details-page.html',
  styleUrl: './customer-details-page.scss',
})
export class CustomerDetailsPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private customersApi = inject(CustomersApiService);
  private ordersApi = inject(CustomerOrdersApiService);
  private discountsApi = inject(CustomerDiscountsApiService);
  private notesApi = inject(CustomerNotesApiService);
  private messageService = inject(MessageService);
  private datePipe = inject(DatePipe);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  loading = signal(true);
  customerId: string | null = null;
  customer = signal<MappedCustomerDetail | null>(null);
  errorMessage = signal<string | null>(null);

  // Edit states
  discountInput = signal<number>(0);
  savingDiscount = signal(false);
  noteInput = signal<string>('');
  savingNote = signal(false);

  ngOnInit() {
    this.titleService.setTitle(`Customer Details | ${this.brandThemeService.companyName()}`);
    this.customerId = this.route.snapshot.paramMap.get('customer_id');

    if (this.customerId) {
      this.fetchData(this.customerId);
    }
  }

  fetchData(id: string) {
    this.loading.set(true);
    this.errorMessage.set(null);

    forkJoin({
      customer: this.customersApi.get(id),
      orders: this.ordersApi.getAll({ userId: id }),
    }).subscribe({
      next: (res: {
        customer: { data: User } | User;
        orders: { data: CustomerOrder[] } | CustomerOrder[];
      }) => {
        const user = 'data' in res.customer ? res.customer.data : res.customer;
        const orders = 'data' in res.orders ? res.orders.data : res.orders;

        const profile = user.customerProfile;
        const discountVal = profile?.discount ?? 0;
        const noteVal = profile?.note ?? '';

        this.discountInput.set(discountVal);
        this.noteInput.set(noteVal);

        this.customer.set({
          id: user.id || '',
          name: user.name || `${user.firstName} ${user.lastName}`,
          type: user.userType === UserType.CUSTOMER ? 'Registered' : 'Guest',
          companyName: profile?.companyName || 'N/A',
          email: user.email || null,
          lastOnline: user.lastLoginAt
            ? this.datePipe.transform(user.lastLoginAt, 'MMMM d, y h:mm a') || 'Never'
            : 'Never',
          isInactive: user.isInactive ?? false,
          inactivityReason: user.inactivityReason ?? null,
          registeredAt: user.createdAt
            ? this.datePipe.transform(user.createdAt, 'MMMM d, y h:mm a') || 'N/A'
            : 'N/A',
          lastOrderAt: user.lastOrderAt
            ? this.datePipe.transform(user.lastOrderAt, 'MMMM d, y h:mm a') || 'Never'
            : 'Never',
          facebook:
            user.customerSocials?.find(
              (s: CustomerSocial) => s.platform === SocialPlatform.FACEBOOK
            )?.url || 'N/A',
          linkedin:
            user.customerSocials?.find(
              (s: CustomerSocial) => s.platform === SocialPlatform.LINKEDIN
            )?.url || 'N/A',
          website:
            user.customerSocials?.find((s: CustomerSocial) => s.platform === SocialPlatform.WEBSITE)
              ?.url || 'N/A',
          discount: discountVal,
          note: noteVal,
          noteUpdatedBy: profile?.noteUpdatedBy || null,
          noteUpdatedAt: profile?.noteUpdatedAt
            ? this.datePipe.transform(profile.noteUpdatedAt, 'MMMM d, y h:mm a')
            : null,
          noteAuthorName: profile?.noteAuthor
            ? `${profile.noteAuthor.firstName || ''} ${profile.noteAuthor.lastName || ''}`.trim() || profile.noteAuthor.email
            : null,
          orders: orders.map((o: CustomerOrder) => ({
            id: o.id,
            trackingId: o.trackingId || o.id,
            orderDate: this.datePipe.transform(o.createdAt, 'MMMM d, y') || '',
            total: parseFloat(o.totalAmount || '0'),
            status: o.statusHistory?.[0]?.status || 'Unknown',
          })),
        });
        this.loading.set(false);
      },
      error: err => {
        console.error('Failed to load customer details', err);
        this.errorMessage.set(
          err.error?.message || err.message || 'Failed to load customer details. Please try again.'
        );
        this.loading.set(false);
      },
    });
  }

  saveDiscount(): void {
    if (!this.customerId) return;
    const val = this.discountInput();
    if (val < 0 || val > 100) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Invalid Discount',
        detail: 'Discount percentage must be between 0 and 100.',
      });
      return;
    }

    this.savingDiscount.set(true);
    this.discountsApi.update(this.customerId, val).subscribe({
      next: () => {
        this.savingDiscount.set(false);
        if (this.customer()) {
          this.customer.update(c => c ? { ...c, discount: val } : null);
        }
        this.messageService.add({
          severity: 'success',
          summary: 'Discount Updated',
          detail: `Customer discount set to ${val}%.`,
        });
      },
      error: err => {
        console.error('Failed to update discount', err);
        this.savingDiscount.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to update customer discount.',
        });
      },
    });
  }

  clearDiscount(): void {
    if (!this.customerId) return;
    this.savingDiscount.set(true);
    this.discountsApi.delete(this.customerId).subscribe({
      next: () => {
        this.savingDiscount.set(false);
        this.discountInput.set(0);
        if (this.customer()) {
          this.customer.update(c => c ? { ...c, discount: 0 } : null);
        }
        this.messageService.add({
          severity: 'info',
          summary: 'Discount Cleared',
          detail: 'Customer discount reset to 0%.',
        });
      },
      error: err => {
        console.error('Failed to clear discount', err);
        this.savingDiscount.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to clear customer discount.',
        });
      },
    });
  }

  saveNote(): void {
    if (!this.customerId) return;
    const val = this.noteInput().trim();

    this.savingNote.set(true);
    this.notesApi.update(this.customerId, val || null).subscribe({
      next: () => {
        this.savingNote.set(false);
        if (this.customer()) {
          this.customer.update(c => c ? { ...c, note: val } : null);
        }
        this.messageService.add({
          severity: 'success',
          summary: 'Note Saved',
          detail: 'Customer internal note updated.',
        });
      },
      error: err => {
        console.error('Failed to save note', err);
        this.savingNote.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to save customer note.',
        });
      },
    });
  }

  clearNote(): void {
    if (!this.customerId) return;
    this.savingNote.set(true);
    this.notesApi.delete(this.customerId).subscribe({
      next: () => {
        this.savingNote.set(false);
        this.noteInput.set('');
        if (this.customer()) {
          this.customer.update(c => c ? { ...c, note: '' } : null);
        }
        this.messageService.add({
          severity: 'info',
          summary: 'Note Cleared',
          detail: 'Customer internal note removed.',
        });
      },
      error: err => {
        console.error('Failed to clear note', err);
        this.savingNote.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to clear customer note.',
        });
      },
    });
  }

  viewOrder(orderId: string) {
    this.router.navigate(['orders', orderId]);
  }

  onBack() {
    this.router.navigate(['customers']);
  }
}
