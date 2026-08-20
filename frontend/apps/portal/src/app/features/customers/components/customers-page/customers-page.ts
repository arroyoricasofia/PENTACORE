import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, effect, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { SelectButtonModule } from 'primeng/selectbutton';
import { SelectModule } from 'primeng/select';
import { ButtonModule } from 'primeng/button';
import { DatePickerModule } from 'primeng/datepicker';
import { CreateCustomer } from '../create-customer/create-customer';
import { MessageModule } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';
import { Router } from '@angular/router';
import { CustomersStore } from '../../store/customers.store';
import { UserType } from '@pentacore/models';
import { DatePipe } from '@angular/common';
import { PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-customers-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    InputGroupModule,
    InputGroupAddonModule,
    InputTextModule,
    AutoCompleteModule,
    SelectButtonModule,
    SelectModule,
    ButtonModule,
    DatePickerModule,
    CreateCustomer,
    MessageModule,
    SkeletonModule,
  ],
  providers: [DatePipe],
  templateUrl: './customers-page.html',
  styleUrl: './customers-page.scss',
})
export class CustomersPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private router = inject(Router);
  readonly store = inject(CustomersStore);
  private datePipe = inject(DatePipe);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  showCreateDialog = false;
  searchValue = signal('');
  selectedFilter = 'All';
  selectedActivity: 'all' | 'active' | 'inactive' | 'never' = 'all';
  selectedDiscountsFilter: 'all' | 'pending' = 'all';
  orderDateRange: Date[] | null = null;
  selectedSort = 'createdAt:desc';
  filteredSuggestions: string[] = [];

  filterOptions = [
    { label: 'All', value: 'All' },
    { label: 'Registered', value: 'Registered' },
    { label: 'Guest', value: 'Guest' },
  ];

  discountsFilterOptions = [
    { label: 'All Discounts', value: 'all' },
    { label: 'Pending Approvals', value: 'pending' },
  ];

  activityOptions = [
    { label: 'All activity', value: 'all' },
    { label: 'Active', value: 'active' },
    { label: 'Inactive', value: 'inactive' },
    { label: 'No orders yet', value: 'never' },
  ];

  sortOptions = [
    { label: 'Newest customer', value: 'createdAt:desc' },
    { label: 'Pending discounts first', value: 'pendingDiscounts:desc' },
    { label: 'Last order: newest', value: 'lastOrderAt:desc' },
    { label: 'Last order: oldest', value: 'lastOrderAt:asc' },
    { label: 'Most orders', value: 'ordersCount:desc' },
  ];

  constructor() {
    effect(() => {
      this.store.setQuery(this.searchValue());
      this.store.load();
    });
  }

  ngOnInit(): void {
    this.titleService.setTitle(`Customers | ${this.brandThemeService.companyName()}`);
  }

  get filteredCustomers() {
    const customers = this.store.customers() || [];
    return customers.map(c => ({
      id: c.id,
      name: `${c.firstName} ${c.lastName}`,
      type: c.userType === UserType.CUSTOMER ? 'Registered' : 'Guest',
      email: c.email,
      contactNo: c.contactNo,
      lastOnline: c.lastLoginAt ? this.datePipe.transform(c.lastLoginAt, 'MMMM d, y') : 'Never',
      orders: c.ordersCount ?? 0,
      isInactive: c.isInactive ?? false,
      inactivityReason: c.inactivityReason ?? null,
      pendingDiscountsCount: Number(c.pendingDiscountsCount || 0),
      lastOrderAt: c.lastOrderAt
        ? this.datePipe.transform(c.lastOrderAt, 'MMMM d, y, h:mm a')
        : null,
    }));
  }

  onActivityChange() {
    this.store.setActivityFilter(this.selectedActivity);
    this.store.load();
  }

  onDiscountsFilterChange() {
    this.store.setPendingDiscountsFilter(this.selectedDiscountsFilter === 'pending');
    this.store.load();
  }

  onOrderTimelineChange() {
    if (this.orderDateRange && this.orderDateRange.length === 2 && this.orderDateRange[0] && this.orderDateRange[1]) {
      const start = this.orderDateRange[0].toISOString();
      // Set end of day for end date
      const endObj = new Date(this.orderDateRange[1]);
      endObj.setHours(23, 59, 59, 999);
      const end = endObj.toISOString();
      this.store.setOrderTimeline(start, end);
    } else if (!this.orderDateRange || this.orderDateRange.length === 0 || !this.orderDateRange[0]) {
      this.store.setOrderTimeline(null, null);
    }
    this.store.load();
  }

  clearOrderTimeline() {
    this.orderDateRange = null;
    this.store.setOrderTimeline(null, null);
    this.store.load();
  }

  onSortChange() {
    const [sort, direction] = this.selectedSort.split(':') as [
      'createdAt' | 'lastOrderAt' | 'ordersCount' | 'pendingDiscounts',
      'asc' | 'desc',
    ];
    this.store.setSort(sort, direction);
    this.store.load();
  }

  onTabChange() {
    let types: UserType[] = [];
    if (this.selectedFilter === 'Registered') {
      types = [UserType.CUSTOMER];
    } else if (this.selectedFilter === 'Guest') {
      types = [UserType.GUEST_CUSTOMER];
    }
    this.store.setTypeFilter(types);
    this.store.load();
  }

  handleCustomerCreated() {
    this.searchValue.set('');
    this.selectedFilter = 'All';
    this.onTabChange();
  }

  viewCustomer(customerId: string) {
    this.router.navigate(['customers', customerId]);
  }
}
