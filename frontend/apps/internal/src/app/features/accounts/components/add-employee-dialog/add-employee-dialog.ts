import { Component, input, model, OnChanges, output, SimpleChanges, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  FormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { RadioButtonModule } from 'primeng/radiobutton';
import { PasswordModule } from 'primeng/password';
import { DividerModule } from 'primeng/divider';
import { MessageModule } from 'primeng/message';
import { WarehouseScope, Warehouse } from '@pentacore/models';
import {
  AccountsCreateApi,
  CreateAccountRequest,
  CreateAccountResponse,
} from '../../services/accounts-create-api';
import { HttpClient } from '@angular/common/http';

// incoming data used when editing an existing user
export interface EmployeeData {
  id: string;
  name?: string;
  email?: string;
  role?: string;
  status?: string;
  warehouseAccess?: string[];
}

function passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
  const password = control.get('password')?.value;
  const confirmPassword = control.get('confirmPassword')?.value;
  if (password && confirmPassword && password !== confirmPassword) {
    control.get('confirmPassword')?.setErrors({ passwordMismatch: true });
    return { passwordMismatch: true };
  }
  return null;
}

@Component({
  selector: 'app-add-employee-dialog',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    DialogModule,
    ButtonModule,
    InputTextModule,
    SelectModule,
    CheckboxModule,
    RadioButtonModule,
    PasswordModule,
    DividerModule,
    MessageModule,
  ],
  templateUrl: './add-employee-dialog.html',
  styleUrl: './add-employee-dialog.scss',
})
export class AddEmployeeDialog implements OnChanges {
  visible = model<boolean>(false);
  mode = input<'create' | 'edit'>('create');
  employeeData = input<EmployeeData | null>(null);

  /** Emits the newly created employee (includes generated password). */
  employeeCreated = output<CreateAccountResponse>();
  /** Emits the updated employee after a successful edit. */
  employeeUpdated = output<CreateAccountResponse>();

  form: FormGroup;
  confirmVisible = model(false);
  submitting = signal(false);
  submitError = signal<string | null>(null);

  /** Password mode for create: 'manual' or 'system'. */
  passwordMode = signal<'manual' | 'system'>('manual');

  readonly roleOptions = [
    { label: 'Sales Manager', value: 'Sales Manager' },
    { label: 'Admin', value: 'Admin' },
    { label: 'Assistant Admin', value: 'Assistant Admin' },
    { label: 'Owner', value: 'Owner' },
    { label: 'System Admin', value: 'System Admin' },
  ];

  warehouseOptions = signal<{ label: string; value: string }[]>([]);

  get isEditMode(): boolean {
    return this.mode() === 'edit';
  }

  get dialogTitle(): string {
    return this.isEditMode ? 'Edit Employee' : 'Add New Employee';
  }

  get submitLabel(): string {
    return this.isEditMode ? 'Save Changes' : 'Create Employee';
  }

  get warehouseScope() {
    return this.form.get('warehouseScope');
  }

  get fullName() {
    return this.form.get('fullName');
  }
  get email() {
    return this.form.get('email');
  }
  get password() {
    return this.form.get('password');
  }
  get confirmPassword() {
    return this.form.get('confirmPassword');
  }
  get assignedRole() {
    return this.form.get('assignedRole');
  }

  private fb = inject(FormBuilder);
  private http = inject(HttpClient);
  private accountsCreateApi = inject(AccountsCreateApi);

  showChangePassword = false;

  constructor() {
    this.form = this.buildForm();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible']?.currentValue === true) {
      this.form = this.buildForm();
      this.submitError.set(null);
      const data = this.employeeData();
      if (this.isEditMode && data !== null) {
        this.patchForm(data);
      }
    }
  }

  onOpen(): void {
    this.showChangePassword = false;
    this.submitError.set(null);
    this.form = this.buildForm();
    this.loadWarehouses();
    const data = this.employeeData();
    if (this.isEditMode && data !== null) {
      this.patchForm(data);
    }
  }

  /** Fetch available warehouses from the API. */
  private loadWarehouses(): void {
    this.http.get<Warehouse[]>('warehouses').subscribe({
      next: (warehouses) => {
        this.warehouseOptions.set(
          warehouses.map((wh) => ({ label: wh.name, value: wh.id }))
        );
      },
      error: () => {
        this.warehouseOptions.set([]);
      },
    });
  }

  /** Handles password mode change from the template. */
  onPasswordModeChange(newMode: 'manual' | 'system'): void {
    if (this.passwordMode() === newMode) return;
    
    this.passwordMode.set(newMode);

    const passwordCtrl = this.form.get('password');
    const confirmCtrl = this.form.get('confirmPassword');

    if (newMode === 'manual') {
      passwordCtrl?.setValidators([Validators.required, Validators.minLength(8)]);
      confirmCtrl?.setValidators(Validators.required);
    } else {
      passwordCtrl?.clearValidators();
      confirmCtrl?.clearValidators();
      passwordCtrl?.reset('');
      confirmCtrl?.reset('');
    }

    passwordCtrl?.updateValueAndValidity();
    confirmCtrl?.updateValueAndValidity();
  }

  /** Toggle "Change Password" section in edit mode. */
  onToggleChangePassword(): void {
    this.showChangePassword = !this.showChangePassword;

    const passwordCtrl = this.form.get('password');
    const confirmCtrl = this.form.get('confirmPassword');

    if (this.showChangePassword) {
      passwordCtrl?.setValidators([Validators.required, Validators.minLength(8)]);
      confirmCtrl?.setValidators(Validators.required);
    } else {
      passwordCtrl?.clearValidators();
      confirmCtrl?.clearValidators();
      passwordCtrl?.reset('');
      confirmCtrl?.reset('');
    }

    passwordCtrl?.updateValueAndValidity();
    confirmCtrl?.updateValueAndValidity();
  }

  onSubmit(): void {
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
    if (this.form.dirty) {
      this.confirmVisible.set(true);
    } else {
      this.visible.set(false);
    }
  }

  onConfirmDiscard(): void {
    this.confirmVisible.set(false);
    this.visible.set(false);
  }

  onCancelDiscard(): void {
    this.confirmVisible.set(false);
  }

  // ─── Private helpers ───────────────────────────────────────────────

  private handleCreate(): void {
    const formVal = this.form.value;
    const nameParts = this.splitName(formVal.fullName);

    const base = {
      firstName: nameParts.firstName,
      lastName: nameParts.lastName,
      email: formVal.email,
      role: this.mapRole(formVal.assignedRole),
      isActive: formVal.accountStatus === 'Active',
    };

    const scopeFields =
      formVal.warehouseScope === 'specific'
        ? { scope: WarehouseScope.SPECIFIC as const, warehouses: formVal.warehouseAccess ?? [] }
        : { scope: WarehouseScope.ALL as const };

    const passwordFields =
      this.passwordMode() === 'manual'
        ? {
            passwordMode: 'manual' as const,
            password: formVal.password,
            confirmPassword: formVal.confirmPassword,
          }
        : { passwordMode: 'system' as const };

    const request: CreateAccountRequest = { ...base, ...scopeFields, ...passwordFields };

    this.accountsCreateApi.createAccount(request).subscribe({
      next: (response) => {
        this.submitting.set(false);
        this.employeeCreated.emit(response);
        this.visible.set(false);
      },
      error: (err) => {
        this.submitting.set(false);
        this.submitError.set(err?.error?.message ?? 'Failed to create employee. Please try again.');
      },
    });
  }

  private handleUpdate(): void {
    const data = this.employeeData();
    if (!data?.id) return;

    const formVal = this.form.value;
    const nameParts = this.splitName(formVal.fullName);

    const body: Record<string, unknown> = {
      firstName: nameParts.firstName,
      lastName: nameParts.lastName,
      email: formVal.email,
      role: this.mapRole(formVal.assignedRole),
      isActive: formVal.accountStatus === 'Active',
      scope: formVal.warehouseScope === 'specific' ? WarehouseScope.SPECIFIC : WarehouseScope.ALL,
    };

    if (formVal.warehouseScope === 'specific') {
      body['warehouses'] = formVal.warehouseAccess ?? [];
    }

    // Password handling for edit mode
    if (this.showChangePassword) {
      body['passwordMode'] = 'manual';
      body['password'] = formVal.password;
      body['confirmPassword'] = formVal.confirmPassword;
    }

    this.accountsCreateApi.updateAccount(data.id, body).subscribe({
      next: (response) => {
        this.submitting.set(false);
        this.employeeUpdated.emit(response);
        this.visible.set(false);
      },
      error: (err) => {
        this.submitting.set(false);
        this.submitError.set(err?.error?.message ?? 'Failed to update employee. Please try again.');
      },
    });
  }

  /** Splits "First Last" into firstName / lastName parts. */
  private splitName(fullName: string): { firstName: string; lastName: string } {
    const trimmed = (fullName ?? '').trim();
    const spaceIndex = trimmed.indexOf(' ');
    if (spaceIndex === -1) {
      return { firstName: trimmed, lastName: '' };
    }
    return {
      firstName: trimmed.substring(0, spaceIndex),
      lastName: trimmed.substring(spaceIndex + 1).trim(),
    };
  }

  /** Maps a role label string to its numeric ID. Extend as needed. */
  private mapRole(role: string): number {
    const roleMap: Record<string, number> = {
      'Sales Manager': 1,
      Admin: 2,
      'Assistant Admin': 3,
      Owner: 4,
      'System Admin': 5,
    };
    return roleMap[role] ?? 0;
  }

  private patchForm(employee: EmployeeData): void {
    this.showChangePassword = false;
    const hasSpecificWarehouses =
      employee.warehouseAccess && employee.warehouseAccess.length > 0;
    this.form.patchValue({
      fullName: employee.name ?? '',
      email: employee.email ?? '',
      assignedRole: employee.role ?? null,
      accountStatus: employee.status ?? 'Active',
      warehouseScope: hasSpecificWarehouses ? 'specific' : 'all',
      warehouseAccess: employee.warehouseAccess ?? [],
    });
    if (this.isEditMode) {
      this.form.get('password')?.clearValidators();
      this.form.get('password')?.updateValueAndValidity();
      this.form.get('confirmPassword')?.clearValidators();
      this.form.get('confirmPassword')?.updateValueAndValidity();
    }
  }

  private buildForm(): FormGroup {
    return this.fb.group(
      {
        fullName: ['', [Validators.required, Validators.minLength(2)]],
        email: ['', [Validators.required, Validators.email]],
        password: ['', [Validators.required, Validators.minLength(8)]],
        confirmPassword: ['', Validators.required],
        assignedRole: [null, Validators.required],
        warehouseScope: ['all', Validators.required],
        warehouseAccess: [[]],
        accountStatus: ['Active', Validators.required],
      },
      { validators: passwordMatchValidator },
    );
  }
}
