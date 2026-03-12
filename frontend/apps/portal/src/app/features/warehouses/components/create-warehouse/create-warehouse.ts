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

  isEditMode = false;
  warehouseId: string | null = null;
  // Form fields
  warehouseName = '';
  streetAddress = '';
  city = '';
  country = '';
  province = '';
  selectedStatus = 'operational';

  statusOptions = [
    { label: 'Operational', value: 'operational' },
    { label: 'Offline', value: 'offline' },
  ];

  staffList: StaffMember[] = [
    { id: '1', name: '', role: '' },
    { id: '2', name: '', role: '' },
  ];

  private nextStaffId = 3;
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

    if (this.isEditMode) {
      this.loadWarehouse(this.warehouseId!);
    }
  }

  private loadWarehouse(_id: string): void {
    // TODO: replace with real API call
    const mock = {
      name: 'Warehouse A',
      streetAddress: '123 Street name',
      city: 'Mandaluyong',
      country: 'Philippines',
      province: 'Metro Manila',
      status: 'operational',
      staff: [
        { id: '1', name: 'juan-dela-cruz', role: 'supervisor' },
        { id: '2', name: 'maria-santos', role: 'asst-admin' },
      ],
    };

    this.warehouseName = mock.name;
    this.streetAddress = mock.streetAddress;
    this.city = mock.city;
    this.country = mock.country;
    this.province = mock.province;
    this.selectedStatus = mock.status;
    this.staffList = mock.staff;
  }

  staffNameOptions = [
    { label: 'Juan Dela Cruz', value: 'juan-dela-cruz' },
    { label: 'Maria Santos', value: 'maria-santos' },
    { label: 'Pedro Reyes', value: 'pedro-reyes' },
  ];

  staffRoleOptions = [
    { label: 'Warehouse Supervisor', value: 'supervisor' },
    { label: 'Assistant Administrator', value: 'asst-admin' },
    { label: 'Inventory Clerk', value: 'inventory-clerk' },
    { label: 'Forklift Operator', value: 'forklift-operator' },
  ];

  addStaff(): void {
    this.staffList.push({ id: String(this.nextStaffId++), name: '', role: '' });
  }

  removeStaff(id: string): void {
    this.staffList = this.staffList.filter(s => s.id !== id);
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

    this.router.navigate(['/warehouses'], {
      queryParams: { toast: this.isEditMode ? 'updated' : 'created' },
    });
  }
}
