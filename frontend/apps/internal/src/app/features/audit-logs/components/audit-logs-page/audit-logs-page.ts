import { Component, inject, OnInit } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

// PrimeNG Modules
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { DialogModule } from 'primeng/dialog';
import { CheckboxModule } from 'primeng/checkbox';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { AutoCompleteModule, AutoCompleteCompleteEvent } from 'primeng/autocomplete';
import { DatePickerModule } from 'primeng/datepicker';

interface AuditLog {
  timestamp: string;
  user: string;
  role: string;
  action: string;
  status: string;
  ipAddress: string;
}

@Component({
  selector: 'app-audit-logs-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    ButtonModule,
    InputTextModule,
    DialogModule,
    CheckboxModule,
    SelectModule,
    TagModule,
    InputGroupModule,
    InputGroupAddonModule,
    AutoCompleteModule,
    DatePickerModule,
  ],
  templateUrl: './audit-logs-page.html',
  styleUrl: './audit-logs-page.scss',
})
export class AuditLogsPage implements OnInit {
  // Modal State
  isFilterVisible = false;

  // Search
  searchQuery = '';
  searchSuggestions: string[] = [];

  // Table Data
  auditLogs: AuditLog[] = [];
  filteredAuditLogs: AuditLog[] = [];

  // Filter Form Models
  selectedSort: string | null = null;
  sortOptions = [
    { label: 'Latest', value: 'latest' },
    { label: 'Oldest', value: 'oldest' },
  ];

  selectedRoles: string[] = [];

  selectedStatus: string | null = null;
  statusOptions = [
    { label: 'Success', value: 'Success' },
    { label: 'Failed', value: 'Failed' },
  ];

  startDate: Date | null = null;
  endDate: Date | null = null;

  selectedPreset: string | null = null;
  presetOptions = [
    { label: 'Today', value: 'today' },
    { label: 'Last 7 Days', value: '7days' },
    { label: 'Last 30 Days', value: '30days' },
  ];

  specificTime = '';

  private title = inject(Title);

  ngOnInit() {
    this.title.setTitle('Audit Logs │ Pentacore');
    // Generate mock data
    this.auditLogs = [
      {
        timestamp: '2026-02-17 08:01 AM',
        user: 'Admin User',
        role: 'Admin',
        action: 'System Login',
        status: 'Success',
        ipAddress: '192.168.1.10',
      },
      {
        timestamp: '2026-02-17 08:15 AM',
        user: 'Jane Doe',
        role: 'Sales Manager',
        action: 'Exported Report',
        status: 'Success',
        ipAddress: '192.168.1.12',
      },
      {
        timestamp: '2026-02-17 08:45 AM',
        user: 'John Smith',
        role: 'Warehouse Operator',
        action: 'Deleted Inventory',
        status: 'Failed',
        ipAddress: '192.168.1.15',
      },
      {
        timestamp: '2026-02-17 09:00 AM',
        user: 'System',
        role: 'System',
        action: 'Automated Backup',
        status: 'Success',
        ipAddress: 'localhost',
      },
      {
        timestamp: '2026-02-17 09:12 AM',
        user: 'Mike Ross',
        role: 'Assistant Admin',
        action: 'Created Account',
        status: 'Success',
        ipAddress: '192.168.1.20',
      },
      {
        timestamp: '2026-02-17 09:30 AM',
        user: 'Admin User',
        role: 'Admin',
        action: 'Updated Settings',
        status: 'Success',
        ipAddress: '192.168.1.10',
      },
      {
        timestamp: '2026-02-17 09:45 AM',
        user: 'Jane Doe',
        role: 'Sales Manager',
        action: 'System Login',
        status: 'Success',
        ipAddress: '192.168.1.12',
      },
      {
        timestamp: '2026-02-17 10:05 AM',
        user: 'Sarah Connor',
        role: 'Owner',
        action: 'Viewed Audit Logs',
        status: 'Success',
        ipAddress: '192.168.1.5',
      },
      {
        timestamp: '2026-02-17 10:15 AM',
        user: 'John Smith',
        role: 'Warehouse Operator',
        action: 'Updated Stock',
        status: 'Success',
        ipAddress: '192.168.1.15',
      },
      {
        timestamp: '2026-02-17 10:25 AM',
        user: 'Unknown',
        role: 'Guest',
        action: 'Failed Login Attempt',
        status: 'Failed',
        ipAddress: '10.0.0.55',
      },
      {
        timestamp: '2026-02-17 10:40 AM',
        user: 'Mike Ross',
        role: 'Assistant Admin',
        action: 'Reset Password',
        status: 'Success',
        ipAddress: '192.168.1.20',
      },
      {
        timestamp: '2026-02-17 11:00 AM',
        user: 'Admin User',
        role: 'Admin',
        action: 'System Login',
        status: 'Success',
        ipAddress: '192.168.1.10',
      },
      {
        timestamp: '2026-02-17 11:15 AM',
        user: 'Jane Doe',
        role: 'Sales Manager',
        action: 'Generated Invoice',
        status: 'Success',
        ipAddress: '192.168.1.12',
      },
      {
        timestamp: '2026-02-17 11:30 AM',
        user: 'System',
        role: 'System',
        action: 'Database Sync',
        status: 'Success',
        ipAddress: 'localhost',
      },
      {
        timestamp: '2026-02-17 11:45 AM',
        user: 'John Smith',
        role: 'Warehouse Operator',
        action: 'System Login',
        status: 'Success',
        ipAddress: '192.168.1.15',
      },
      {
        timestamp: '2026-02-17 12:05 PM',
        user: 'Admin User',
        role: 'Admin',
        action: 'Deleted Account',
        status: 'Failed',
        ipAddress: '192.168.1.10',
      },
      {
        timestamp: '2026-02-17 12:20 PM',
        user: 'Sarah Connor',
        role: 'Owner',
        action: 'System Login',
        status: 'Success',
        ipAddress: '192.168.1.5',
      },
      {
        timestamp: '2026-02-17 12:45 PM',
        user: 'Mike Ross',
        role: 'Assistant Admin',
        action: 'Exported Users CSV',
        status: 'Success',
        ipAddress: '192.168.1.20',
      },
      {
        timestamp: '2026-02-17 01:00 PM',
        user: 'Jane Doe',
        role: 'Sales Manager',
        action: 'Updated Client Data',
        status: 'Success',
        ipAddress: '192.168.1.12',
      },
      {
        timestamp: '2026-02-17 01:15 PM',
        user: 'Unknown',
        role: 'Guest',
        action: 'Unauthorized Access',
        status: 'Failed',
        ipAddress: '10.0.0.55',
      },
      {
        timestamp: '2026-02-17 01:30 PM',
        user: 'Admin User',
        role: 'Admin',
        action: 'Modified Permissions',
        status: 'Success',
        ipAddress: '192.168.1.10',
      },
      {
        timestamp: '2026-02-17 01:45 PM',
        user: 'John Smith',
        role: 'Warehouse Operator',
        action: 'Added New Item',
        status: 'Success',
        ipAddress: '192.168.1.15',
      },
      {
        timestamp: '2026-02-17 02:00 PM',
        user: 'System',
        role: 'System',
        action: 'Health Check',
        status: 'Success',
        ipAddress: 'localhost',
      },
      {
        timestamp: '2026-02-17 02:15 PM',
        user: 'Sarah Connor',
        role: 'Owner',
        action: 'Approved Request',
        status: 'Success',
        ipAddress: '192.168.1.5',
      },
      {
        timestamp: '2026-02-17 02:30 PM',
        user: 'Jane Doe',
        role: 'Sales Manager',
        action: 'System Logout',
        status: 'Success',
        ipAddress: '192.168.1.12',
      },
      {
        timestamp: '2026-02-17 02:45 PM',
        user: 'Mike Ross',
        role: 'Assistant Admin',
        action: 'System Logout',
        status: 'Success',
        ipAddress: '192.168.1.20',
      },
      {
        timestamp: '2026-02-17 03:00 PM',
        user: 'Admin User',
        role: 'Admin',
        action: 'Viewed Audit Logs',
        status: 'Success',
        ipAddress: '192.168.1.10',
      },
      {
        timestamp: '2026-02-17 03:15 PM',
        user: 'John Smith',
        role: 'Warehouse Operator',
        action: 'System Logout',
        status: 'Success',
        ipAddress: '192.168.1.15',
      },
      {
        timestamp: '2026-02-17 03:30 PM',
        user: 'System',
        role: 'System',
        action: 'Cache Cleared',
        status: 'Success',
        ipAddress: 'localhost',
      },
      {
        timestamp: '2026-02-17 03:45 PM',
        user: 'Admin User',
        role: 'Admin',
        action: 'System Logout',
        status: 'Success',
        ipAddress: '192.168.1.10',
      },
    ];

    this.filteredAuditLogs = [...this.auditLogs];
  }

  // Search functionality
  onSearch(event: AutoCompleteCompleteEvent): void {
    const query = event.query.toLowerCase();
    this.searchSuggestions = [
      ...new Set(
        this.auditLogs
          .filter(
            (log) =>
              log.user.toLowerCase().includes(query) ||
              log.action.toLowerCase().includes(query) ||
              log.role.toLowerCase().includes(query),
          )
          .flatMap((log) => [log.user, log.action]),
      ),
    ];
  }

  applySearch(): void {
    const q = this.searchQuery.toLowerCase();
    this.filteredAuditLogs = q
      ? this.auditLogs.filter(
          (log) =>
            log.user.toLowerCase().includes(q) ||
            log.action.toLowerCase().includes(q) ||
            log.role.toLowerCase().includes(q) ||
            log.ipAddress.toLowerCase().includes(q),
        )
      : [...this.auditLogs];
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.applySearch();
  }

  // Modal Actions
  showFilter() {
    this.isFilterVisible = true;
  }

  applyFilter() {
    this.isFilterVisible = false;
    console.log('Filters Applied:', {
      sort: this.selectedSort,
      roles: this.selectedRoles,
      status: this.selectedStatus,
      start: this.startDate,
      end: this.endDate,
      preset: this.selectedPreset,
      time: this.specificTime,
    });

    // Apply filters logic here
    let filtered = [...this.auditLogs];

    // Filter by roles
    if (this.selectedRoles.length > 0) {
      filtered = filtered.filter((log) => this.selectedRoles.includes(log.role));
    }

    // Filter by status
    if (this.selectedStatus) {
      filtered = filtered.filter((log) => log.status === this.selectedStatus);
    }

    this.filteredAuditLogs = filtered;
  }

  resetFilter() {
    this.selectedSort = null;
    this.selectedRoles = [];
    this.selectedStatus = null;
    this.startDate = null;
    this.endDate = null;
    this.selectedPreset = null;
    this.specificTime = '';
    this.filteredAuditLogs = [...this.auditLogs];
  }

  deleteLog(log: AuditLog) {
    console.log('Delete log:', log);
    // Implement delete logic
  }

  /**
   * Maps audit log status to PrimeNG tag severity
   * Matches inventory/accounts table status colors
   */
  getStatusSeverity(status: string): 'success' | 'danger' | 'warning' | 'secondary' {
    switch (status) {
      case 'Success':
        return 'success'; // Green
      case 'Failed':
        return 'danger'; // Red
      default:
        return 'secondary'; // Gray
    }
  }

  /**
   * Returns custom styles for status tags matching inventory design
   */
  getStatusStyle(status: string): Record<string, string> {
    const baseStyle = {
      fontSize: '0.75rem',
      padding: '0.35rem 0.75rem',
      borderRadius: '1rem',
      fontWeight: '500',
    };

    switch (status) {
      case 'Success':
        return {
          ...baseStyle,
          backgroundColor: '#cbffde',
          color: '#15845d',
          border: 'none',
        };
      case 'Failed':
        return {
          ...baseStyle,
          backgroundColor: '#ffc4c4',
          color: '#b91c1c',
          border: 'none',
        };
      default:
        return {
          ...baseStyle,
          backgroundColor: '#d8d9dc',
          color: '#374151',
          border: 'none',
        };
    }
  }
}
