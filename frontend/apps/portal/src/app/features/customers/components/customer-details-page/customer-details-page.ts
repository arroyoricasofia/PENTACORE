import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, signal } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageModule } from 'primeng/message';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { CustomersApiService } from '../../services/customers-api';
import { CustomerOrdersApiService } from '../../../orders/services/customer-orders-api';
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

export interface MappedCustomerDetail {
  id: string;
  name: string;
  type: string;
  companyName: string;
  email: string | null;
  lastOnline: string;
  facebook: string;
  linkedin: string;
  website: string;
  orders: {
    orderId: string;
    orderDate: string;
    total: number;
    status: string;
  }[];
}

@Component({
  selector: 'app-customer-details-page',
  standalone: true,
  imports: [CommonModule, FormsModule, ButtonModule, TableModule, MessageModule],
  providers: [DatePipe],
  templateUrl: './customer-details-page.html',
  styleUrl: './customer-details-page.scss',
})
export class CustomerDetailsPage implements OnInit {
  private titleService = inject(Title);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private customersApi = inject(CustomersApiService);
  private ordersApi = inject(CustomerOrdersApiService);
  private datePipe = inject(DatePipe);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  loading = signal(true);
  customerId: string | null = null;
  customer = signal<MappedCustomerDetail | null>(null);
  errorMessage = signal<string | null>(null);

  ngOnInit() {
    this.titleService.setTitle('Customer Details | Pentacore');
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

        this.customer.set({
          id: user.id || '',
          name: user.name || `${user.firstName} ${user.lastName}`,
          type: user.userType === UserType.CUSTOMER ? 'Registered' : 'Guest',
          companyName: user.customerProfile?.companyName || 'N/A',
          email: user.email || null,
          lastOnline: user.lastLoginAt
            ? this.datePipe.transform(user.lastLoginAt, 'MMMM d, y h:mm a') || 'Never'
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
          orders: orders.map((o: CustomerOrder) => ({
            orderId: o.id,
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

  viewOrder(orderId: string) {
    this.router.navigate(['orders', orderId]);
  }

  onBack() {
    this.router.navigate(['customers']);
  }
}
