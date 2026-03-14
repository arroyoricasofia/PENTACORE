import { Component, OnInit, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { WarehouseApiService } from '../../services/warehouse-api';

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
  private warehouseApi = inject(WarehouseApiService);

  warehouseId: string | null = null;

  warehouse: WarehouseDetail = {
    id: '',
    name: '',
    status: 'Operational',
    warehouseId: '',
    dateCreated: new Date(),
    streetAddress: '',
    city: '',
    province: '',
    country: '',
    staff: [],
  };

  ngOnInit(): void {
    this.warehouseId = this.route.snapshot.paramMap.get('id');
    if (this.warehouseId) {
      this.loadWarehouse(this.warehouseId);
    }
  }

  loadWarehouse(id: string): void {
    this.warehouseApi.get(id).subscribe((data: any) => {
      const w = data.warehouse;
      const staff = data.staff;

      this.warehouse = {
        id: w.id,
        name: w.name,
        status: w.isActive ? 'Operational' : 'Offline',
        warehouseId: w.id.substring(0, 8).toUpperCase(),
        dateCreated: w.createdAt ? new Date(w.createdAt) : new Date(),
        streetAddress: w.address?.addressLine || 'N/A',
        city: w.address?.city?.cityName || 'N/A',
        province: w.address?.province?.provinceName || 'N/A',
        country: w.address?.country?.name || 'N/A',
        staff: staff.map((s: any) => ({
          id: s.id,
          name: `${s.firstName} ${s.lastName}`,
          role: 'Staff Member', // Role is not clearly defined in API response for staff
          dateAdded: new Date(), // Placeholder as dateAdded is not in staff object
        })),
      };
    });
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
    if (this.warehouse) {
      this.router.navigate(['/warehouses/create'], {
        queryParams: { id: this.warehouse.id },
      });
    }
  }

  onEditStaff(): void {
    if (this.warehouse) {
      this.router.navigate(['/warehouses/create'], {
        queryParams: { id: this.warehouse.id },
      });
    }
  }
}

