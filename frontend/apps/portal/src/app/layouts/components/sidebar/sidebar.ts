import { Component, DestroyRef, EventEmitter, inject, Input, OnInit, Output, effect, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationEnd, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { AuthService } from '../../../core/services/auth-service';
import { BrandThemeService } from '../../../core/services/brand-theme.service';
import { BadgeCountersService } from '../../../core/services/badge-counters.service';
import { PermissionAction, UserType } from '@pentacore/models';
import { ConfirmationService, MessageService } from 'primeng/api';

interface MenuItem {
  icon: string;
  label: string;
  routerLink?: string | unknown[];
  exact?: boolean;
  queryParams?: Record<string, string>;
  children?: MenuItem[];
  isOpen?: boolean;
  isActive?: boolean;
  permission?: PermissionAction;
  permissions?: PermissionAction[];
  roles?: UserType[];
  badgeKey?: string;
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss',
})
export class Sidebar implements OnInit {
  @Input() isSidebarCollapsed = false;
  @Output() sidebarToggle = new EventEmitter<void>();
  isCollapsed = false;
  private auth = inject(AuthService);
  protected brandThemeService = inject(BrandThemeService);
  protected badgeCounters = inject(BadgeCountersService);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private destroyRef = inject(DestroyRef);
  private _menuItems = signal<MenuItem[]>([]);

  constructor() {
    effect(() => {
      const _user = this.auth.currentUser();
      this._menuItems.set(this.filterMenuItems(this.RAW_MENU_ITEMS));
      this.updateOpenMenusBasedOnRoute(this.router.url);
    });
  }

  get menuItems(): MenuItem[] {
    return this._menuItems();
  }

  ngOnInit(): void {
    this.badgeCounters.refresh();

    this.updateOpenMenusBasedOnRoute(this.router.url);

    this.router.events
      .pipe(
        filter((e): e is NavigationEnd => e instanceof NavigationEnd),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((event: NavigationEnd) => {
        this.updateOpenMenusBasedOnRoute(event.urlAfterRedirects || event.url);
      });
  }

  private readonly RAW_MENU_ITEMS: MenuItem[] = [
    {
      label: 'Dashboard',
      icon: 'pi pi-fw pi-home',
      routerLink: '/dashboard',
      permission: PermissionAction.DASHBOARD_READ,
    },
    {
      label: 'Store',
      icon: 'pi pi-fw pi-shopping-cart',
      badgeKey: 'store._total',
      children: [
        {
          label: 'Orders',
          icon: 'pi pi-fw pi-shopping-bag',
          routerLink: '/orders/list',
          exact: true,
          permissions: [
            PermissionAction.ORDER_READ,
            PermissionAction.SALES_AGENT_SALES_READ,
            PermissionAction.DELIVERY_ZONES_MANAGE,
          ],
          badgeKey: 'store.orders',
        },
        {
          label: 'Create Quotation',
          icon: 'pi pi-fw pi-plus-circle',
          routerLink: '/orders/create',
          permission: PermissionAction.QUOTATION_CREATE,
        },
        {
          label: 'Payment Approvals',
          icon: 'pi pi-fw pi-verified',
          routerLink: '/payment-approvals',
          permission: PermissionAction.PAYMENT_APPROVAL_MANAGE,
          badgeKey: 'store.paymentApprovals',
        },
        {
          label: 'Customers',
          icon: 'pi pi-fw pi-users',
          routerLink: '/customers',
          permission: PermissionAction.CUSTOMER_READ,
          badgeKey: 'store.customers',
        },
        {
          label: 'Customer Requests',
          icon: 'pi pi-fw pi-comments',
          routerLink: '/requests',
          permission: PermissionAction.REFUND_READ,
          badgeKey: 'store.requests',
        },
        {
          label: 'Coupons & Promotions',
          icon: 'pi pi-fw pi-gift',
          routerLink: '/promotions',
          permission: PermissionAction.COUPON_READ,
        },
      ],
    },
    {
      label: 'Inventory',
      icon: 'pi pi-fw pi-warehouse',
      badgeKey: 'inventory._total',
      children: [
        {
          label: 'Stock Levels',
          icon: 'pi pi-fw pi-warehouse',
          routerLink: '/inventory',
          permission: PermissionAction.INVENTORY_READ,
          badgeKey: 'inventory.criticalStock',
        },
        {
          label: 'Receiving',
          icon: 'pi pi-fw pi-truck',
          routerLink: '/receiving',
          permission: PermissionAction.RECEIVING_READ,
          badgeKey: 'inventory.receiving',
        },
        {
          label: 'Releasing',
          icon: 'pi pi-fw pi-clipboard',
          routerLink: '/releasing',
          permission: PermissionAction.RELEASING_READ,
          badgeKey: 'inventory.releasing',
        },
        {
          label: 'Adjustments',
          icon: 'pi pi-fw pi-arrows-alt',
          routerLink: '/adjustments',
          permission: PermissionAction.ADJUSTMENT_READ,
          badgeKey: 'inventory.adjustments',
        },
        {
          label: 'Discrepancies',
          icon: 'pi pi-fw pi-exclamation-triangle',
          routerLink: '/discrepancies',
          permission: PermissionAction.DISCREPANCIES_READ,
          badgeKey: 'inventory.discrepancies',
        },
        {
          label: 'Warehouses',
          icon: 'pi pi-fw pi-building',
          routerLink: '/warehouses',
          permission: PermissionAction.WAREHOUSE_READ,
        },
      ],
    },
    {
      label: 'Procurement',
      icon: 'pi pi-fw pi-box',
      children: [
        {
          label: 'Products',
          icon: 'pi pi-fw pi-box',
          routerLink: '/product',
          permission: PermissionAction.PRODUCT_READ,
        },
        {
          label: 'Categories',
          icon: 'pi pi-fw pi-tag',
          routerLink: '/category',
          permission: PermissionAction.CATEGORY_MANAGE,
        },
        {
          label: 'Ordering',
          icon: 'pi pi-fw pi-file-edit',
          routerLink: '/purchase-orders',
          permission: PermissionAction.PROCUREMENT_MANAGE,
          badgeKey: 'inventory.ordering',
        },
        {
          label: 'Suppliers',
          icon: 'pi pi-fw pi-truck',
          routerLink: '/suppliers',
          permission: PermissionAction.SUPPLIER_READ,
        },
      ],
    },
    {
      label: 'Insights',
      icon: 'pi pi-fw pi-chart-line',
      badgeKey: 'forecast._total',
      children: [
        {
          label: 'Sales Analytics',
          icon: 'pi pi-fw pi-chart-line',
          routerLink: '/sales',
          permission: PermissionAction.SALES_READ,
        },
        {
          label: 'Budgeting',
          icon: 'pi pi-fw pi-wallet',
          routerLink: '/budgeting',
          permission: PermissionAction.BUDGET_READ,
        },
        {
          label: 'Forecast Model',
          icon: 'pi pi-fw pi-server',
          routerLink: '/model',
          permission: PermissionAction.SALES_READ,
        },
      ],
    },
    {
      label: 'Communication',
      icon: 'pi pi-fw pi-comment',
      badgeKey: 'communication._total',
      children: [
        {
          label: 'Chat',
          icon: 'pi pi-fw pi-comments',
          routerLink: '/chat',
          permission: PermissionAction.CHAT_READ,
          badgeKey: 'communication.chat',
        }
      ],
    },
    {
      label: 'Administration',
      icon: 'pi pi-fw pi-shield',
      children: [
        {
          label: 'Accounts',
          icon: 'pi pi-fw pi-user',
          routerLink: '/accounts',
          permission: PermissionAction.EMPLOYEE_READ,
        },
        {
          label: 'Brand Settings',
          icon: 'pi pi-fw pi-at',
          routerLink: '/brand',
          permission: PermissionAction.BRAND_READ,
        },
        {
          label: 'Facebook Pages',
          icon: 'pi pi-fw pi-facebook',
          routerLink: '/facebook-pages',
          permission: PermissionAction.FACEBOOK_PAGES_MANAGE,
        },
        {
          label: 'Audit Logs',
          icon: 'pi pi-fw pi-clock',
          routerLink: '/audit-logs',
          roles: [UserType.ROOT, UserType.SYSTEM_ADMIN],
        },
      ],
    },
  ];

  filterMenuItems(items: MenuItem[]): MenuItem[] {
    return items
      .filter(item => {
        if (item.permission && !this.auth.hasPermission(item.permission)) {
          return false;
        }
        if (
          item.permissions &&
          item.permissions.length > 0 &&
          !item.permissions.some(p => this.auth.hasPermission(p))
        ) {
          return false;
        }
        if (item.roles && item.roles.length > 0) {
          if (!this.auth.hasRole(...item.roles)()) {
            return false;
          }
        }
        return true;
      })
      .map(item => {
        if (item.children) {
          return {
            ...item,
            children: this.filterMenuItems(item.children),
          };
        }
        return item;
      })
      .filter(item => {
        if (item.children && item.children.length === 0 && !item.routerLink) {
          return false;
        }
        return true;
      });
  }

  getBadgeCount(badgeKey?: string): number {
    return this.badgeCounters.getBadgeCount(badgeKey);
  }

  formatBadge(count: number): string {
    if (count > 99) return '99+';
    return count.toString();
  }

  activeItem: MenuItem | null = null;

  toggleSidebar() {
    this.sidebarToggle.emit();
  }

  toggleMenuItem(item: MenuItem) {
    if (!this.isSidebarCollapsed) {
      if (item.children) {
        const willOpen = !item.isOpen;
        this.menuItems.forEach(menuItem => {
          if (menuItem !== item) {
            menuItem.isOpen = false;
            menuItem.isActive = false;
          }
        });
        item.isOpen = willOpen;
        item.isActive = willOpen;
      } else {
        this.menuItems.forEach(menuItem => {
          menuItem.isOpen = false;
          menuItem.isActive = menuItem === item;
        });
      }
    }
  }

  onChildItemClick(parent: MenuItem, _child: MenuItem) {
    this.menuItems.forEach(menuItem => {
      if (menuItem !== parent) {
        menuItem.isOpen = false;
        menuItem.isActive = false;
      }
    });
    parent.isOpen = true;
    parent.isActive = true;
  }

  onFooterActionClick() {
    this.menuItems.forEach(menuItem => {
      menuItem.isOpen = false;
      menuItem.isActive = false;
    });
  }

  private updateOpenMenusBasedOnRoute(url: string): void {
    if (!url) return;
    const currentUrlTree = this.router.parseUrl(url);
    const primaryPath =
      '/' +
      (currentUrlTree.root.children['primary']?.segments.map(s => s.path).join('/') || '');

    let matchedParent: MenuItem | null = null;

    for (const parent of this.menuItems) {
      if (parent.children && parent.children.length > 0) {
        const hasActiveChild = parent.children.some(child => {
          if (!child.routerLink) return false;
          const linkStr =
            typeof child.routerLink === 'string'
              ? child.routerLink
              : Array.isArray(child.routerLink)
              ? child.routerLink.join('/')
              : '';
          if (!linkStr) return false;
          const cleanLink = linkStr.startsWith('/') ? linkStr : '/' + linkStr;

          if (child.exact) {
            return primaryPath === cleanLink;
          }
          return primaryPath === cleanLink || primaryPath.startsWith(cleanLink + '/');
        });

        if (hasActiveChild) {
          matchedParent = parent;
          break;
        }
      }
    }

    this.menuItems.forEach(item => {
      if (item.children) {
        const isMatched = matchedParent === item;
        item.isOpen = isMatched;
        item.isActive = isMatched;
      } else {
        item.isActive = !matchedParent && !!item.routerLink;
      }
    });
  }

  onLogout() {
    this.confirmationService.confirm({
      header: 'Confirm Logout',
      message: 'Are you sure you want to sign out of the portal?',
      icon: 'pi pi-sign-out',
      acceptLabel: 'Log Out',
      rejectLabel: 'Stay Signed In',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.auth.logout().subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Logged Out',
              detail: 'You have been signed out successfully.',
            });
            this.router.navigate(['/auth/login']);
          },
          error: () => {
            this.messageService.add({
              severity: 'warn',
              summary: 'Logout Incomplete',
              detail:
                'Your session could not be closed cleanly, but you will be redirected to login.',
            });
            this.router.navigate(['/auth/login']);
          },
        });
      },
    });
  }
}
