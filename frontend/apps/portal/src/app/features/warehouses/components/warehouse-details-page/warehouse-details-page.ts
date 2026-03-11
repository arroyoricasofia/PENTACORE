import { Component, OnInit, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';

interface StaffMember {
  id: string;
  name: string;
  role: string;
  dateAdded: Date;
}

interface WarehouseDetail {
  id: string;
  name: string;
  status: 'Operational' | 'Offline';
  warehouseId: string;
  dateCreated: Date;
  streetAddress: string;
  city: string;
  province: string;
  country: string;
  staff: StaffMember[];
}

@Component({
  selector: 'app-warehouse-details-page',
  imports: [CommonModule, DatePipe, ButtonModule],
  templateUrl: './warehouse-details-page.html',
  styleUrl: './warehouse-details-page.scss',
})
export class WarehouseDetailsPage implements OnInit {
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  warehouseId: string | null = null;

  warehouse: WarehouseDetail = {
    id: '1',
    name: 'Warehouse A',
    status: 'Operational',
    warehouseId: 'WH-01',
    dateCreated: new Date('2024-01-15'),
    streetAddress: 'Street 23',
    city: 'City A',
    province: 'Province A',
    country: 'Philippines',
    staff: [
      { id: '1', name: 'Juan Dela Cruz', role: 'Sales Manager', dateAdded: new Date('2024-01-15') },
      { id: '2', name: 'Juan Dela Cruz', role: 'Admin', dateAdded: new Date('2024-02-01') },
      {
        id: '3',
        name: 'Juan Dela Cruz',
        role: 'Assistant Admin',
        dateAdded: new Date('2024-03-10'),
      },
      {
        id: '4',
        name: 'Juan Dela Cruz',
        role: 'Warehouse Supervisor',
        dateAdded: new Date('2024-04-05'),
      },
    ],
  };

  ngOnInit(): void {
    this.warehouseId = this.route.snapshot.paramMap.get('id');
    // TODO: fetch warehouse details by this.warehouseId
  }

  getRoleBadgeClass(role: string): string {
    switch (role.toLowerCase()) {
      case 'sales manager':
        return 'badge-purple';
      case 'admin':
        return 'badge-blue';
      case 'assistant admin':
        return 'badge-indigo';
      case 'warehouse supervisor':
        return 'badge-yellow';
      default:
        return 'badge-gray';
    }
  }

  onBack(): void {
    this.router.navigate(['/warehouses']);
  }

  onEditBasicInfo(): void {
    this.router.navigate(['/warehouses/create'], {
      queryParams: { id: this.warehouse.id },
    });
  }

  onEditStaff(): void {
    this.router.navigate(['/warehouses/create'], {
      queryParams: { id: this.warehouse.id },
    });
  }
}
