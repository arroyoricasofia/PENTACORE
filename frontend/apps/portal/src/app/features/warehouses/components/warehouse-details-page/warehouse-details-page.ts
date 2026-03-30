import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { CommonModule, DatePipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { WarehouseApiService } from '../../services/warehouse-api';
import { User, Warehouse } from '@pentacore/models';

interface StaffMember {
  id: string;
  name: string;
  role: string;
  dateAdded: Date | null;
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
  imports: [CommonModule, DatePipe, ButtonModule, ToastModule],
  providers: [MessageService],
  templateUrl: './warehouse-details-page.html',
  styleUrl: './warehouse-details-page.scss',
})
export class WarehouseDetailsPage implements OnInit {
  private titleService = inject(Title);

  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private warehouseApi = inject(WarehouseApiService);
  private messageService = inject(MessageService);
  private cdr = inject(ChangeDetectorRef);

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
    this.titleService.setTitle('Warehouse Details | Pentacore');
    this.warehouseId = this.route.snapshot.paramMap.get('warehouse_id');
    if (this.warehouseId) {
      this.loadWarehouse(this.warehouseId);
    }
  }

  loadWarehouse(id: string): void {
    this.warehouseApi.getById(id).subscribe({
      next: (response: any) => {
        console.log('Warehouse details response:', response);
        
        // Correctly extract warehouse and staff from the response
        const w = response.warehouse || (response.data && response.data.warehouse) || response.data || response;
        const staff = response.staff || (response.data && response.data.staff) || [];

        this.warehouse = {
          id: w.id || '',
          name: w.name || 'N/A',
          status: w.isActive ? 'Operational' : 'Offline',
          warehouseId: w.id ? w.id.substring(0, 8).toUpperCase() : 'N/A',
          dateCreated: w.createdAt ? new Date(w.createdAt) : new Date(),
          streetAddress: w.address?.addressLine || w.address?.street || 'N/A',
          city: w.address?.cityMunicipality || 'N/A',
          province: w.address?.province || 'N/A',
          country: w.address?.country?.name || 'N/A',
          staff: staff.map((s: User) => ({
            id: s.id,
            name: `${s.firstName} ${s.lastName}`,
            role: s.roles && s.roles.length > 0 
                ? s.roles.map(r => r.roleName).join(', ') 
                : (s.userType || 'Staff Member'),
            // Backend limitation: createdAt is available on the User model but is not selected
            // in the staff query. Using it if present, otherwise null.
            dateAdded: s.createdAt ? new Date(s.createdAt) : null,
          })),
        };

        this.cdr.detectChanges();
      },
      error: (err: HttpErrorResponse) => {
        let detail = 'Failed to load warehouse details.';
        if (typeof err.error?.message === 'string') {
          detail = err.error.message;
        } else if (typeof err.error === 'string') {
          detail = err.error;
        }

        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail,
        });
      },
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

