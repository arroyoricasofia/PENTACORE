import { Component, EventEmitter, inject, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { AuthService } from '../../../core/services/auth-service';
import {BrandThemeService} from '../../../core/services/brand-theme.service';

interface MenuItem {
  icon: string;
  label: string;
  routerLink?: string;
  children?: MenuItem[];
  isOpen?: boolean;
  isActive?: boolean;
  isStatic?: boolean;
}
@Component({
  selector: 'app-sidebar',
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

  menuItems: MenuItem[] = [
    {
      label: 'Dashboard',
      icon: 'pi pi-fw pi-home',
      routerLink: '/dashboard', // Add your actual route
    },

    {
      label: 'Administrator',
      icon: 'pi pi-fw pi-shield',
      children: [
        {
          label: 'System Administrators',
          icon: 'pi pi-fw pi-user-plus',
          routerLink: '/administrators',
        },
        {
          label: 'Performance Monitoring',
          icon: 'pi pi-fw pi-chart-line',
          routerLink: '/monitoring',
        },
        {
          label: 'Audit Logs',
          icon: 'pi pi-fw pi-clock',
          routerLink: '/audit-logs',
        },
        {
          label: 'Accounts Management',
          icon: 'pi pi-fw pi-users',
          routerLink: '/accounts',
        },
        {
          label: 'Roles Management',
          icon: 'pi pi-fw pi-sitemap',
          routerLink: '/roles',
        },
        {
          label: 'Maintenance',
          icon: 'pi pi-fw pi-lock',
          routerLink: '/maintenance',
        },
        {
          label: 'Backup and Recover',
          icon: 'pi pi-fw pi-server',
          routerLink: '/database',
        },
        {
          label: 'System Settings',
          icon: 'pi pi-fw pi-cog',
          routerLink: '/system-settings',
        },
      ],
    },
  ];

  activeItem: MenuItem | null = null;

  toggleSidebar() {
    this.sidebarToggle.emit();
  }

  toggleMenuItem(item: MenuItem) {
    // do nothing for static (non-interactive) items
    if (item.isStatic) {
      return;
    }

    if (!this.isSidebarCollapsed && item.children) {
      this.menuItems.forEach(menuItem => {
        menuItem.isActive = menuItem === item;
      });

      item.isOpen = !item.isOpen;
    }
  }

  onLogout() {
    this.auth.logout().subscribe({
      next: () => this.router.navigate(['/login']),
      error: () => this.router.navigate(['/login']),
    });
  }
}
