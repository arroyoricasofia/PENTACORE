import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TextareaModule } from 'primeng/textarea';
import { WarehouseApiService } from '../../services/warehouse-api';
import { AccountsApiService } from '../../../accounts/services/accounts-api';
import { AddressApiService } from '../../../../shared/services/address-api';
import { User } from '@pentacore/models';
import { forkJoin } from 'rxjs';
import { AuthService } from '../../../../core/services/auth-service';

interface StaffMember {
  id: string;
  name: string;
  role: string;
}

@Component({
  selector: 'app-create-warehouse',
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
    TextareaModule,
    SelectModule,
    ConfirmDialogModule,
  ],
  providers: [ConfirmationService],
  templateUrl: './create-warehouse.html',
  styleUrl: './create-warehouse.scss',
})
export class CreateWarehouse implements OnInit {
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private route = inject(ActivatedRoute);
  private warehouseApi = inject(WarehouseApiService);
  private accountsApi = inject(AccountsApiService);
  private addressApi = inject(AddressApiService);
  private authService = inject(AuthService);

  isEditMode = false;
  warehouseId: string | null = null;

  // Form fields
  warehouseName = '';
  streetAddress = '';
  city = '';
  country = '';
  province = '';
  selectedStatus = true;

  employees: User[] = [];

  statusOptions = [
    { label: 'Operational', value: true },
    { label: 'Offline', value: false },
  ];

  staffList: StaffMember[] = [];
  originalStaffIds: string[] = [];

  private nextStaffId = 0;
  submitted = false;

  // Validation getters
  get isWarehouseNameInvalid(): boolean {
    return this.submitted && !this.warehouseName.trim();
  }

  get isStreetAddressInvalid(): boolean {
    return this.submitted && !this.streetAddress.trim();
  }

  get isCityInvalid(): boolean {
    return this.submitted && !this.city.trim();
  }

  get isCountryInvalid(): boolean {
    return this.submitted && !this.country.trim();
  }

  get isFormValid(): boolean {
    return (
      !!this.warehouseName.trim() &&
      !!this.streetAddress.trim() &&
      !!this.city.trim() &&
      !!this.country.trim()
    );
  }

  ngOnInit(): void {
    this.warehouseId = this.route.snapshot.queryParamMap.get('id');
    this.isEditMode = !!this.warehouseId;

    this.loadInitialData();
  }

  private loadInitialData(): void {
    this.accountsApi.getAll().subscribe((employees) => {
      this.employees = employees;
      if (this.isEditMode) {
        this.loadWarehouse(this.warehouseId!);
      }
    });
  }

  private loadWarehouse(id: string): void {
    this.warehouseApi.get(id).subscribe((data: any) => {
      const w = data.warehouse;
      const staff = data.staff;

      this.warehouseName = w.name;
      this.selectedStatus = w.isActive;
      this.streetAddress = w.address?.addressLine || '';
      this.country = w.address?.countryId?.toString() || '';
      this.city = w.address?.cityId?.toString() || '';
      this.province = w.address?.provinceId?.toString() || '';

      this.staffList = staff.map((s: any) => ({
        id: s.id,
        name: s.id, // The name select binds to staff.name in HTML
        role: 'supervisor', // Placeholder role
      }));
      this.originalStaffIds = this.staffList.map((s) => s.id);
    });
  }

  get staffNameOptions() {
    return this.employees.map((e) => ({
      label: `${e.firstName} ${e.lastName}`,
      value: e.id,
    }));
  }

  staffRoleOptions = [
    { label: 'Warehouse Supervisor', value: 'supervisor' },
    { label: 'Assistant Administrator', value: 'asst-admin' },
    { label: 'Inventory Clerk', value: 'inventory-clerk' },
    { label: 'Forklift Operator', value: 'forklift-operator' },
  ];

  addStaff(): void {
    const id = `temp-${this.nextStaffId++}`;
    this.staffList.push({ id, name: '', role: '' });
  }

  removeStaff(id: string): void {
    this.staffList = this.staffList.filter((s) => s.id !== id);
  }

  private confirmLeave(destination: () => void): void {
    this.confirmationService.confirm({
      message: 'Are you sure you want to leave? Any unsaved changes will be lost.',
      header: 'Leave Page',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Leave',
      rejectLabel: 'Stay',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: destination,
    });
  }

  onBack(): void {
    this.confirmLeave(() => this.router.navigate(['/warehouses']));
  }

  onCancel(): void {
    this.confirmLeave(() => this.router.navigate(['/warehouses']));
  }

  onSave(): void {
    this.submitted = true;
    if (!this.isFormValid) return;

    const addressDto = {
      userId: this.authService.currentUser()?.id || 'system',
      addressLine: this.streetAddress,
      countryId: Number.parseInt(this.country, 10),
      cityMunicipality: this.city,
      province: this.province,
    };

    const warehouseDto = {
      name: this.warehouseName,
      isActive: this.selectedStatus,
      address: addressDto,
    };

    if (this.isEditMode) {
      this.warehouseApi.update(this.warehouseId!, warehouseDto).subscribe((updatedWarehouse) => {
        this.updateStaff(updatedWarehouse.id);
      });
    } else {
      this.warehouseApi.create(warehouseDto).subscribe((newWarehouse) => {
        this.updateStaff(newWarehouse.id);
      });
    }
  }

  private updateStaff(warehouseId: string): void {
    // In original HTML, staff.name was used for the User ID selection
    const currentStaffIds = this.staffList.map((s) => s.name).filter((id) => !!id && !id.startsWith('temp-'));
    const staffChanges: { id: string; action: 'add' | 'remove' }[] = [];

    // Staff to add
    currentStaffIds.forEach((id) => {
      if (!this.originalStaffIds.includes(id)) {
        staffChanges.push({ id, action: 'add' });
      }
    });

    // Staff to remove
    this.originalStaffIds.forEach((id) => {
      if (!currentStaffIds.includes(id)) {
        staffChanges.push({ id, action: 'remove' });
      }
    });

    if (staffChanges.length > 0) {
      this.warehouseApi.assignStaff(warehouseId, staffChanges).subscribe(() => {
        this.finalizeSave();
      });
    } else {
      this.finalizeSave();
    }
  }

  private finalizeSave(): void {
    this.router.navigate(['/warehouses'], {
      queryParams: { toast: this.isEditMode ? 'updated' : 'created' },
    });
  }
}
