import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TagModule } from 'primeng/tag';
import { MenuModule } from 'primeng/menu';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { MenuItem } from 'primeng/api';

@Component({
  selector: 'app-test-page',
  standalone: true,
  imports: [
    CommonModule,
    TableModule,
    ButtonModule,
    InputTextModule,
    TagModule,
    MenuModule,
    IconFieldModule,
    InputIconModule,
  ],
  templateUrl: './test-page.html',
  styleUrl: './test-page.scss',
})
export class TestPage implements OnInit {
  employees: object[] = [];
  actionItems: MenuItem[] = [];

  ngOnInit() {
    this.actionItems = [
      { label: 'Edit Details', icon: 'pi pi-pencil' },
      { label: 'Deactivate', icon: 'pi pi-user-minus' },
    ];

    const statuses = ['Active', 'Pending', 'Inactive'];
    const roles = [
      'Lead QA',
      'Frontend Developer',
      'Backend Developer',
      'System Admin',
      'UI Designer',
    ];

    // Professional Mock Data for 20 entries
    this.employees = Array.from({ length: 20 }).map((_, i) => ({
      name: `Employee Name ${i + 1}`,
      email: `user${i + 1}@pentacore.com`,
      role: roles[i % roles.length],
      status: statuses[i % 3],
      dateAdded: '2026-02-17',
      lastLogin: i % 3 === 1 ? 'N/A' : '2026-02-17 10:00 AM',
    }));
  }

  getSeverity(status: string) {
    switch (status) {
      case 'Active':
        return 'success';
      case 'Pending':
        return 'warn';
      case 'Inactive':
        return 'danger';
      default:
        return 'secondary';
    }
  }
}
