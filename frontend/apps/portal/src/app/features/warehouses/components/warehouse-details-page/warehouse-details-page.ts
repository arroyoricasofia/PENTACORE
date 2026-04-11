import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { CommonModule, DatePipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { MessageModule } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';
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

interface UserWithPivot extends User {
  $extras?: {
    pivot_role?: string;
    pivot_created_at?: string;
  };
}

@Component({
  selector: 'app-warehouse-details-page',
  standalone: true,
  imports: [CommonModule, DatePipe, ButtonModule, ToastModule, MessageModule, SkeletonModule],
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
  loading = true;
  apiError: string | null = null;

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
    this.loading = true;
    this.apiError = null;
    this.warehouseApi.getById(id).subscribe({
      next: (response: { warehouse: Warehouse; staff: UserWithPivot[] }) => {
        console.log('Warehouse details response:', response);
        
        const w = response.warehouse;
        const staff = (response.staff || []) as UserWithPivot[];

        this.warehouse = {
          id: w.id || '',
          name: w.name || 'N/A',
          status: w.isActive ? 'Operational' : 'Offline',
          warehouseId: w.id ? w.id.substring(0, 8).toUpperCase() : 'N/A',
          dateCreated: w.createdAt ? new Date(w.createdAt) : new Date(),
          streetAddress: w.address?.street || 'N/A',
          city: w.address?.cityMunicipality || 'N/A',
          province: w.address?.province || 'N/A',
          country: w.address?.country?.name || 'N/A',
          staff: staff.map((s: UserWithPivot) => ({
            id: s.id,
            name: `${s.firstName} ${s.lastName}`,
            role: s.$extras?.pivot_role || (s.roles && s.roles.length > 0 
                ? s.roles.map(r => r.roleName).join(', ') 
                : (s.userType || 'Staff Member')),
            // Use pivot creation date (actual assignment date) over account creation date
            dateAdded: s.$extras?.pivot_created_at ? new Date(s.$extras.pivot_created_at) : (s.createdAt ? new Date(s.createdAt) : null),
          })),
        };

        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err: HttpErrorResponse) => {
        let detail = 'Failed to load warehouse details.';
        if (typeof err.error?.message === 'string') {
          detail = err.error.message;
        } else if (typeof err.error === 'string') {
          detail = err.error;
        }

        this.apiError = detail;
        this.loading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail,
        });
        this.cdr.detectChanges();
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
