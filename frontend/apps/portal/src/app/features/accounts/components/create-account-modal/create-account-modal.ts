import {
  Component,
  input,
  model,
  OnChanges,
  output,
  SimpleChanges,
  inject,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { RadioButtonModule } from 'primeng/radiobutton';
import { DividerModule } from 'primeng/divider';
import { MessageModule } from 'primeng/message';
import { SkeletonModule } from 'primeng/skeleton';
import { WarehouseScope, User, Warehouse } from '@pentacore/models';
import { HttpClient } from '@angular/common/http';
import { forkJoin } from 'rxjs';
import { AccountsApiService } from '../../services/accounts-api';
import { RolesApiService } from '../../../roles/services/roles-api';

export interface EmployeeData {
  id?: string;
  firstName?: string;
  lastName?: string;
  name?: string;
  email?: string;
  role?: string;
  status?: string;
  warehouseAccess?: string[];
}

@Component({
  selector: 'app-create-account-modal',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    DialogModule,
    ButtonModule,
    InputTextModule,
    SelectModule,
    CheckboxModule,
    RadioButtonModule,
    DividerModule,
    MessageModule,
    SkeletonModule,
  ],
  templateUrl: './create-account-modal.html',
  styleUrl: './create-account-modal.scss',
})
export class CreateAccountModal implements OnChanges {
  visible = model<boolean>(false);
  mode = input<'create' | 'edit'>('create');
  employeeData = input<EmployeeData | null>(null);
  employeeCreated = output<User>();
  employeeUpdated = output<User>();

  form: FormGroup;
  confirmVisible = model(false);
  submitting = signal(false);
  loading = signal(false);
  submitError = signal<string | null>(null);
  generatedPassword = signal<string | null>(null);
  isCreated = signal(false);

  roleOptions = signal<{ label: string; value: number }[]>([]);
  warehouseOptions = signal<{ label: string; value: string }[]>([]);

  get isEditMode(): boolean {
    return this.mode() === 'edit';
  }

  get dialogTitle(): string {
    return this.isEditMode ? 'Edit Employee' : 'Add New Employee';
  }

  get submitLabel(): string {
    if (this.isCreated()) return 'Close';
    return this.isEditMode ? 'Save Changes' : 'Create Employee';
  }

  get firstName() {
    return this.form.get('firstName');
  }

  get lastName() {
    return this.form.get('lastName');
  }

  get email() {
    return this.form.get('email');
  }

  get assignedRole() {
    return this.form.get('assignedRole');
  }

  get warehouseScope() {
    return this.form.get('warehouseScope');
  }

  private readonly fb = inject(FormBuilder);
  private readonly http = inject(HttpClient);
  private readonly accountsApi = inject(AccountsApiService);
  private readonly rolesApi = inject(RolesApiService);

  constructor() {
    this.form = this.buildForm();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible']?.currentValue === true) {
      this.form = this.buildForm();
      this.submitError.set(null);
      this.isCreated.set(false);
      this.generatedPassword.set(null);
      const data = this.employeeData();
      if (this.isEditMode && data !== null) {
        this.patchForm(data);
      }
    }
  }

  onOpen(): void {
    this.submitError.set(null);
    this.isCreated.set(false);
    this.generatedPassword.set(null);
    this.form = this.buildForm();
    this.loading.set(true);

    forkJoin({
      roles: this.rolesApi.getAll(),
      warehouses: this.http.get<Warehouse[]>('warehouses'),
    }).subscribe({
      next: ({ roles, warehouses }) => {
        this.loading.set(false);
        // Filter out the "Owner" role — portal users must not be assigned Owner
        this.roleOptions.set(
          roles
            .filter(r => r.roleName?.toLowerCase() !== 'owner')
            .map(r => ({ label: r.roleName, value: r.id }))
        );

        this.warehouseOptions.set(warehouses.map(wh => ({ label: wh.name, value: wh.id })));

        const data = this.employeeData();
        if (this.isEditMode && data !== null) {
          this.patchForm(data);
        }
      },
      error: () => {
        this.loading.set(false);
        this.roleOptions.set([]);
        this.warehouseOptions.set([]);
      },
    });
  }

  onSubmit(): void {
    if (this.isCreated()) {
      this.visible.set(false);
      return;
    }

    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    this.submitting.set(true);
    this.submitError.set(null);

    if (this.isEditMode) {
      this.handleUpdate();
    } else {
      this.handleCreate();
    }
  }

  onCloseAttempt(): void {
    if (this.isCreated() || !this.form.dirty) {
      this.visible.set(false);
    } else {
      this.confirmVisible.set(true);
    }
  }

  onConfirmDiscard(): void {
    this.confirmVisible.set(false);
    this.visible.set(false);
  }

  onCancelDiscard(): void {
    this.confirmVisible.set(false);
  }

  onResetPassword(): void {
    const data = this.employeeData();
    if (!data?.id) return;

    this.submitting.set(true);
    this.accountsApi.resetPassword(data.id).subscribe({
      next: (res: { password: string }) => {
        this.submitting.set(false);
        this.generatedPassword.set(res.password);
      },
      error: (err: { error?: { message?: string } }) => {
        this.submitting.set(false);
        this.submitError.set(err?.error?.message ?? 'Failed to reset password.');
      },
    });
  }

  // ─── Private helpers ───────────────────────────────────────────────

  private handleCreate(): void {
    const formVal = this.form.value;
    const isSpecific = formVal.warehouseScope === 'specific';

    const dto = isSpecific
      ? {
          firstName: formVal.firstName,
          lastName: formVal.lastName,
          email: formVal.email,
          role: formVal.assignedRole,
          scope: WarehouseScope.SPECIFIC as const,
          warehouses: (formVal.warehouseAccess ?? []) as string[],
        }
      : {
          firstName: formVal.firstName,
          lastName: formVal.lastName,
          email: formVal.email,
          role: formVal.assignedRole,
          scope: WarehouseScope.ALL as const,
        };

    this.accountsApi.create(dto).subscribe({
      next: (response: User & { password?: string }) => {
        this.submitting.set(false);
        const pwd = response.password || 'No password found in response';
        this.generatedPassword.set(pwd);
        this.isCreated.set(true);
        this.form.disable();
        this.employeeCreated.emit(response);
      },
      error: err => {
        this.submitting.set(false);
        this.submitError.set(err?.error?.message ?? 'Failed to create employee. Please try again.');
      },
    });
  }

  private handleUpdate(): void {
    const data = this.employeeData();
    if (!data?.id) return;

    const formVal = this.form.getRawValue();

    const basicInfo$ = this.accountsApi.updateAccount(data.id, {
      firstName: formVal.firstName,
      lastName: formVal.lastName,
      email: formVal.email,
    });

    const roleId = formVal.assignedRole;
    const scope =
      formVal.warehouseScope === 'specific' ? WarehouseScope.SPECIFIC : WarehouseScope.ALL;
    const warehouses = formVal.warehouseScope === 'specific' ? (formVal.warehouseAccess ?? []) : [];

    const role$ = this.accountsApi.updateRole(data.id, roleId);
    const warehouse$ = this.accountsApi.updateWarehousePermission(data.id, { scope, warehouses });

    forkJoin([basicInfo$, role$, warehouse$]).subscribe({
      next: ([basicRes, roleRes, warehouseRes]) => {
        this.submitting.set(false);
        // Merge results to get the most complete user state
        const updatedEmployee = {
          ...basicRes,
          roles: roleRes.roles,
          warehouseAccess: warehouseRes.warehouseAccess,
        };
        this.employeeUpdated.emit(updatedEmployee);
        this.visible.set(false);
      },
      error: err => {
        this.submitting.set(false);
        this.submitError.set(err?.error?.message ?? 'Failed to update employee. Please try again.');
      },
    });
  }

  private patchForm(employee: EmployeeData): void {
    const hasSpecificWarehouses = employee.warehouseAccess && employee.warehouseAccess.length > 0;

    let roleId = employee.role;
    if (typeof employee.role === 'string') {
      const found = this.roleOptions().find(opt => opt.label === employee.role);
      if (found) roleId = found.value.toString();
    }

    this.form.patchValue({
      firstName: employee.firstName ?? (employee.name ? employee.name.split(' ')[0] : ''),
      lastName:
        employee.lastName ?? (employee.name ? employee.name.split(' ').slice(1).join(' ') : ''),
      email: employee.email ?? '',
      assignedRole: roleId ? Number(roleId) : null,
      warehouseScope: hasSpecificWarehouses ? 'specific' : 'all',
      warehouseAccess: employee.warehouseAccess ?? [],
    });

    if (this.isEditMode) {
      this.form.get('firstName')?.disable();
      this.form.get('lastName')?.disable();
      this.form.get('email')?.disable();
    } else {
      this.form.get('firstName')?.enable();
      this.form.get('lastName')?.enable();
      this.form.get('email')?.enable();
    }
  }

  private buildForm(): FormGroup {
    return this.fb.group({
      firstName: ['', [Validators.required, Validators.minLength(2)]],
      lastName: ['', [Validators.required, Validators.minLength(1)]],
      email: [
        '',
        [
          Validators.required,
          Validators.email,
          Validators.pattern(/^[a-zA-Z0-9._%+-]+@gmail\.com$/i),
        ],
      ],
      assignedRole: [null, Validators.required],
      warehouseScope: ['all', Validators.required],
      warehouseAccess: [[]],
    });
  }
}
