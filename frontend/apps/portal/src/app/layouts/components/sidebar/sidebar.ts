import { Component, EventEmitter, inject, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/services/auth-service';
import { BrandThemeService } from '../../../core/services/brand-theme.service';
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
  roles?: UserType[];
}

@Component({
  selector: 'app-sidebar',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive],
  templateUrl: './sidebar.html',
  styleUrl: './sidebar.scss',
})
export class Sidebar {
  @Input() isSidebarCollapsed = false;
  @Output() sidebarToggle = new EventEmitter<void>();
  isCollapsed = false;
  private auth = inject(AuthService);
  protected brandThemeService = inject(BrandThemeService);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  menuItems: MenuItem[] = this.filterMenuItems([
    {
      label: 'Dashboard',
      icon: 'pi pi-fw pi-home',
      routerLink: '/dashboard',
      permission: PermissionAction.DASHBOARD_READ,
    },
    {
      label: 'Inventory',
      icon: 'pi pi-fw pi-sitemap',
      children: [
        {
          label: 'Inventory',
          icon: 'pi pi-fw pi-warehouse',
          routerLink: '/inventory',
          permission: PermissionAction.INVENTORY_READ,
        },
        {
          label: 'Discrepancies',
          icon: 'pi pi-fw pi-exclamation-triangle',
          routerLink: '/discrepancies',
          permission: PermissionAction.DISCREPANCIES_READ,
        },
        {
          label: 'Releasing',
          icon: 'pi pi-fw pi-clipboard',
          routerLink: '/releasing',
          permission: PermissionAction.RELEASING_READ,
        },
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
          label: 'Receiving',
          icon: 'pi pi-fw pi-truck',
          routerLink: '/receiving',
          permission: PermissionAction.RECEIVING_READ,
        },
        {
          label: 'Ordering',
          icon: 'pi pi-fw pi-objects-column',
          routerLink: '/purchase-orders',
          permission: PermissionAction.PROCUREMENT_MANAGE,
        },
        {
          label: 'Adjustments',
          icon: 'pi pi-fw pi-arrows-alt',
          routerLink: '/adjustments',
          permission: PermissionAction.ADJUSTMENT_READ,
        },
        {
          label: 'Warehouses',
          icon: 'pi pi-fw pi-warehouse',
          routerLink: '/warehouses',
          permission: PermissionAction.WAREHOUSE_READ,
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
      label: 'Store',
      icon: 'pi pi-fw pi-shopping-cart',
      children: [
        {
          label: 'Customer Request',
          icon: 'pi pi-fw pi-comments',
          routerLink: '/requests',
          permission: PermissionAction.REFUND_READ,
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
        },
        {
          label: 'Orders',
          icon: 'pi pi-fw pi-shopping-bag',
          routerLink: '/orders/list',
          exact: true,
          permission: PermissionAction.ORDER_READ,
        },
        {
          label: 'Customers',
          icon: 'pi pi-fw pi-users',
          routerLink: '/customers',
          permission: PermissionAction.CUSTOMER_READ,
        },
        {
          label: 'Promotions',
          icon: 'pi pi-fw pi-gift',
          routerLink: '/promotions',
          permission: PermissionAction.COUPON_READ,
        },
        {
          label: 'Sales',
          icon: 'pi pi-fw pi-chart-line',
          routerLink: '/sales',
          permission: PermissionAction.SALES_READ,
        },
        {
          label: 'Model',
          icon: 'pi pi-fw pi-server',
          routerLink: '/model',
          permission: PermissionAction.SALES_READ,
        },
      ],
    },
    {
      label: 'Communication',
      icon: 'pi pi-fw pi-comment',
      children: [
        {
          label: 'Chat',
          icon: 'pi pi-fw pi-comments',
          routerLink: '/chat',
          permission: PermissionAction.CHAT_READ,
        },
        {
          label: 'Facebook Pages',
          icon: 'pi pi-fw pi-facebook',
          routerLink: '/facebook-pages',
          permission: PermissionAction.FACEBOOK_PAGES_MANAGE,
        },
      ],
    },
    {
      label: 'Administration',
      icon: 'pi pi-fw pi-user',
      children: [
        {
          label: 'Audit Logs',
          icon: 'pi pi-fw pi-clock',
          routerLink: '/audit-logs',
          roles: [UserType.ROOT, UserType.SYSTEM_ADMIN],
        },
        {
          label: 'Brand',
          icon: 'pi pi-fw pi-at',
          routerLink: '/brand',
          permission: PermissionAction.BRAND_READ,
        },
        {
          label: 'Accounts Management',
          icon: 'pi pi-fw pi-user',
          routerLink: '/accounts',
          permission: PermissionAction.EMPLOYEE_READ,
        },
      ],
    },
  ]);

  filterMenuItems(items: MenuItem[]): MenuItem[] {
    return items
      .filter(item => {
        if (item.permission && !this.auth.hasPermission(item.permission)) {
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

  activeItem: MenuItem | null = null;

  toggleSidebar() {
    this.sidebarToggle.emit();
  }

  toggleMenuItem(item: MenuItem) {
    if (!this.isSidebarCollapsed && item.children) {
      this.menuItems.forEach(menuItem => {
        menuItem.isActive = menuItem === item;
      });

      item.isOpen = !item.isOpen;
    }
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
