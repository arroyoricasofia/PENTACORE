import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

interface Role {
  id: number;
  name: string;
  description: string;
  userCount: number;
}

interface PermissionGroup {
  name: string;
  expanded: boolean;
  enabledCount: number;
  total: number;
}

@Component({
  selector: 'app-roles-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './roles-page.html',
  styleUrl: './roles-page.scss',
})
export class RolesPage {
  // Mock Data
  roles: Role[] = [
    { id: 1, name: 'Owner', description: 'Full System Access', userCount: 3 },
    { id: 2, name: 'Admin', description: 'Full System Access', userCount: 1 },
    { id: 3, name: 'Assistant Admin', description: 'Full System Access', userCount: 1 },
    { id: 4, name: 'Sales Manager', description: 'Manage orders and customers', userCount: 5 },
  ];

  selectedRole: Role = this.roles[0];
  warehouseAccess: 'all' | 'specific' = 'specific';

  // Specific Warehouse toggles
  warehouses = { A: true, B: false, C: false };

  // Permission Accordions State
  permissionGroups: PermissionGroup[] = [
    { name: 'Orders Management', expanded: true, enabledCount: 0, total: 6 },
    { name: 'Inventory Management', expanded: false, enabledCount: 0, total: 6 },
  ];

  // Actions
  selectRole(role: Role) {
    this.selectedRole = role;
  }

  toggleGroup(group: PermissionGroup) {
    group.expanded = !group.expanded;
  }

  showAlert(actionName: string) {
    alert(`Action Triggered: ${actionName}`);
  }
}
