import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';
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
    this.warehouseId = this.route.snapshot.paramMap.get('id');
    if (this.warehouseId) {
      this.loadWarehouse(this.warehouseId);
    }
  }

  loadWarehouse(id: string): void {
    this.warehouseApi.get(id).subscribe({
      next: (data: { warehouse: Warehouse; staff: User[] }) => {
        const w = data.warehouse;
        const staff = data.staff;

        this.warehouse = {
          id: w.id,
          name: w.name,
          status: w.isActive ? 'Operational' : 'Offline',
          warehouseId: w.id.substring(0, 8).toUpperCase(),
          dateCreated: w.createdAt ? new Date(w.createdAt) : new Date(),
          streetAddress: w.address?.street || 'N/A',
          city: w.address?.cityMunicipality || 'N/A',
          province: w.address?.province || 'N/A',
          country: w.address?.country?.name || 'N/A',
          staff: staff.map((s: User) => ({
            id: s.id,
            name: `${s.firstName} ${s.lastName}`,
            // Backend limitation: getWarehouseById only selects id, firstName, lastName, email
            // for staff users. The User model has userType and roles[] but they are not included
            // in the staff query. Using userType as a fallback label if available.
            role: s.userType ?? 'Staff Member',
            // Backend limitation: createdAt is available on the User model but is not selected
            // in the staff query. Using it if present, otherwise null.
            dateAdded: s.createdAt ? new Date(s.createdAt) : null,
          })),
        };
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

