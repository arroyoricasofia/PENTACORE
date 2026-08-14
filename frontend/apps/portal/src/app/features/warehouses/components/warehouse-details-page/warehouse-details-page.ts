import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject, ChangeDetectorRef, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { CommonModule, DatePipe } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { MessageModule } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { WarehouseApiService } from '../../services/warehouse-api';
import { User, Warehouse, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { FormsModule } from '@angular/forms';
import { SelectModule } from 'primeng/select';
import { AccountsApiService } from '../../../accounts/services/accounts-api';
import { UserType } from '@pentacore/models';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

interface StaffMember {
  id: string;
  name: string;
  role: string;
  expiresAt: string | null;
  inherited: boolean;
}

interface WarehouseDetail {
  id: string;
  name: string;
  status: 'Operational' | 'Offline';
  isDefault: boolean;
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
  standalone: true,
  imports: [
    CommonModule,
    DatePipe,
    FormsModule,
    ButtonModule,
    ToastModule,
    MessageModule,
    SkeletonModule,
    SelectModule,
    ConfirmDialogModule,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './warehouse-details-page.html',
  styleUrl: './warehouse-details-page.scss',
})
export class WarehouseDetailsPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private warehouseApi = inject(WarehouseApiService);
  private messageService = inject(MessageService);
  private cdr = inject(ChangeDetectorRef);
  private accountsApi = inject(AccountsApiService);
  protected authService = inject(AuthService);

  private confirmationService = inject(ConfirmationService);
  readonly PermissionAction = PermissionAction;
  readonly canManageAccess = this.authService.hasRole(UserType.ROOT, UserType.SYSTEM_ADMIN);

  settingDefault = false;

  employeeOptions = signal<{ label: string; value: string; role: string }[]>([]);
  selectedEmployeeId: string | null = null;
  selectedDuration: number | null = null;
  selectedExpiresAtLocal = '';
  savingAccess = false;
  durationOptions = [
    { label: 'Permanent', value: null },
    { label: '8 hours', value: 480 },
    { label: '1 day', value: 1440 },
    { label: '1 week', value: 10080 },
    { label: 'Custom date & time', value: 0 },
  ];

  warehouseId: string | null = null;
  loading = true;
  apiError: string | null = null;

  warehouse: WarehouseDetail = {
    id: '',
    name: '',
    status: 'Operational',
    isDefault: false,
    warehouseId: '',
    dateCreated: new Date(),
    streetAddress: '',
    city: '',
    province: '',
    country: '',
    staff: [],
  };

  ngOnInit(): void {
    this.titleService.setTitle(`Warehouse Details | ${this.brandThemeService.companyName()}`);
    this.warehouseId = this.route.snapshot.paramMap.get('warehouse_id');
    if (this.warehouseId) {
      this.loadWarehouse(this.warehouseId);
      if (this.canManageAccess()) this.loadEmployees();
    }
  }

  loadWarehouse(id: string, showSkeleton = true): void {
    if (showSkeleton) this.loading = true;
    this.apiError = null;
    this.warehouseApi.getById(id, true).subscribe({
      next: (response: { warehouse: Warehouse; staff: User[] }) => {
        const w = response.warehouse;
        const staff = (response.staff || []) as User[];

        this.warehouse = {
          id: w.id || '',
          name: w.name || 'N/A',
          status: w.isActive ? 'Operational' : 'Offline',
          isDefault: w.isDefault || false,
          warehouseId: w.id ? w.id.substring(0, 8).toUpperCase() : 'N/A',
          dateCreated: w.createdAt ? new Date(w.createdAt) : new Date(),
          streetAddress: w.address?.addressLine || 'N/A',
          city: w.address?.cityMunicipality || 'N/A',
          province: w.address?.province || 'N/A',
          country: w.address?.country?.name || 'N/A',
          staff: staff
            .map((s: User) => {
              const matchingScope = s.warehouseScopes?.find(scope => scope.warehouseId === w.id);
              return {
                id: s.id,
                name: `${s.firstName || ''} ${s.lastName || ''}`.trim() || s.email,
                role:
                  matchingScope?.role ||
                  (s.roles && s.roles.length > 0
                    ? s.roles.map(r => r.roleName).join(', ')
                    : s.userType || 'Staff Member'),
                expiresAt: matchingScope?.expiresAt ?? null,
                inherited: s.warehouseScope === 'all',
              };
            })
            .sort((a, b) => (a.inherited === b.inherited ? 0 : a.inherited ? 1 : -1)),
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

  loadEmployees(): void {
    // Only load employees restricted to specific warehouses (specificWarehouseOnly: true)
    this.accountsApi.getNames({
      specificWarehouseOnly: true,
      scope: undefined
    }).subscribe({
      next: employees => {
        this.employeeOptions.set(
          employees.map(employee => ({
            label: `${employee.firstName} ${employee.lastName}`,
            value: employee.id,
            role: employee.roles?.map(role => role.roleName).join(', ') || 'Employee',
          }))
        );
      },
      error: () => this.employeeOptions.set([]),
    });
  }

  addAccess(force = false): void {
    if (!this.warehouseId || !this.selectedEmployeeId) return;
    if (this.selectedDuration === 0 && !this.selectedExpiresAtLocal) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Expiration required',
        detail: 'Choose the date and time when warehouse access should expire.',
      });
      return;
    }

    const employee = this.employeeOptions().find(option => option.value === this.selectedEmployeeId);
    const expiresAt =
      this.selectedDuration === 0
        ? new Date(this.selectedExpiresAtLocal).toISOString()
        : undefined;
    this.savingAccess = true;
    this.warehouseApi
      .assignStaff(this.warehouseId, [
        {
          id: this.selectedEmployeeId,
          action: 'add',
          role: employee?.role,
          durationMinutes:
            this.selectedDuration !== null && this.selectedDuration > 0
              ? this.selectedDuration
              : undefined,
          expiresAt,
          force,
        },
      ])
      .subscribe({
        next: () => {
          this.savingAccess = false;
          this.selectedEmployeeId = null;
          this.selectedDuration = null;
          this.selectedExpiresAtLocal = '';
          this.messageService.add({
            severity: 'success',
            summary: 'Access assigned',
            detail: 'Warehouse access is active immediately.',
          });
          this.loadWarehouse(this.warehouseId!, false);
        },
        error: (err: HttpErrorResponse) => {
          this.savingAccess = false;
          if (err.status === 409 || err.error?.conflict) {
            this.confirmationService.confirm({
              header: 'Active Scope Confirmation',
              message:
                err.error?.message ||
                'This employee already has an active scope for this warehouse. Assigning a new scope will immediately expire the current active scope. Are you sure you want to proceed?',
              icon: 'pi pi-exclamation-triangle',
              acceptLabel: 'Yes, Replace Scope',
              rejectLabel: 'Cancel',
              acceptButtonProps: { severity: 'warn' },
              accept: () => {
                this.addAccess(true);
              },
            });
            return;
          }

          this.messageService.add({
            severity: 'error',
            summary: 'Unable to assign access',
            detail: err.error?.message ?? 'Warehouse access could not be assigned.',
          });
        },
      });
  }

  removeAccess(staff: StaffMember): void {
    if (!this.warehouseId) return;
    this.confirmationService.confirm({
      header: 'Remove Warehouse Access',
      message: `Are you sure you want to remove ${staff.name}'s warehouse access?`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, Remove',
      rejectLabel: 'Cancel',
      acceptButtonProps: { severity: 'danger' },
      accept: () => {
        this.savingAccess = true;
        this.warehouseApi
          .assignStaff(this.warehouseId!, [{ id: staff.id, action: 'remove' }])
          .subscribe({
            next: () => {
              this.savingAccess = false;
              this.warehouse.staff = this.warehouse.staff.filter(s => s.id !== staff.id);
              this.messageService.add({
                severity: 'success',
                summary: 'Access removed',
                detail: `${staff.name} no longer has access to this warehouse.`,
              });
              this.loadWarehouse(this.warehouseId!, false);
            },
            error: (err: HttpErrorResponse) => {
              this.savingAccess = false;
              this.messageService.add({
                severity: 'error',
                summary: 'Unable to remove access',
                detail: err.error?.message ?? 'Warehouse access could not be removed.',
              });
            },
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
    if (this.warehouseId) {
      this.router.navigate(['/warehouses/edit', this.warehouseId]);
    }
  }

  onSetDefault(): void {
    if (!this.warehouseId || this.settingDefault) return;
    this.confirmationService.confirm({
      header: 'Set Default Warehouse',
      message: `Are you sure you want to set "${this.warehouse.name}" as the default warehouse? The current default warehouse will be unset.`,
      icon: 'pi pi-star',
      acceptLabel: 'Set as Default',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-warning',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.settingDefault = true;
        this.warehouseApi.setDefault(this.warehouseId!).subscribe({
          next: () => {
            this.settingDefault = false;
            // Patch local state — no full page reload needed
            this.warehouse = { ...this.warehouse, isDefault: true };
            this.cdr.detectChanges();
            this.messageService.add({
              severity: 'success',
              summary: 'Default Warehouse Set',
              detail: `"${this.warehouse.name}" is now the default warehouse.`,
            });
          },
          error: (err: HttpErrorResponse) => {
            this.settingDefault = false;
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err.error?.message ?? 'Failed to set default warehouse.',
            });
          }
        });
      },
    });
  }

}
