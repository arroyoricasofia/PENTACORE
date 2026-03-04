import { Component, input, model, OnChanges, output, SimpleChanges, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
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

export interface NewEmployeeForm {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  assignedRole: string | null;
  warehouseAccess: string[];
  accountStatus: string;
}

// incoming data used when editing an existing user; fields are optional
export interface EmployeeData {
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

  employeeCreated = output<NewEmployeeForm>();
  employeeUpdated = output<NewEmployeeForm>();

  form: FormGroup;
  confirmVisible = model(false);

  readonly roleOptions = [
    { label: 'Sales Manager', value: 'Sales Manager' },
    { label: 'Admin', value: 'Admin' },
    { label: 'Assistant Admin', value: 'Assistant Admin' },
    { label: 'Owner', value: 'Owner' },
    { label: 'System Admin', value: 'System Admin' },
  ];

  readonly warehouseOptions = [
    { label: 'Warehouse A', value: 'A' },
    { label: 'Warehouse B', value: 'B' },
    { label: 'Warehouse C', value: 'C' },
    { label: 'Warehouse D', value: 'D' },
  ];

  get isEditMode(): boolean {
    return this.mode() === 'edit';
  }

  get dialogTitle(): string {
    return this.isEditMode ? 'Edit Employee' : 'Add New Employee';
  }

  get submitLabel(): string {
    return this.isEditMode ? 'Save Changes' : 'Create Employee';
  }

  // prefer inject() over constructor injection for tree-shakeable providers
  private fb = inject(FormBuilder);

  constructor() {
    this.form = this.buildForm();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible']?.currentValue === true) {
      this.form = this.buildForm();
      const data = this.employeeData();
      if (this.isEditMode && data !== null) {
        this.patchForm(data);
      }
    }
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

  showChangePassword = false;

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

  onOpen(): void {
    this.showChangePassword = false;
    this.form = this.buildForm();
    const data = this.employeeData();
    if (this.isEditMode && data !== null) {
      this.patchForm(data);
    }
  }

  onSubmit(): void {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;
    if (this.isEditMode) {
      this.employeeUpdated.emit(this.form.value as NewEmployeeForm);
    } else {
      this.employeeCreated.emit(this.form.value as NewEmployeeForm);
    }
    this.visible.set(false);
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

  private patchForm(employee: EmployeeData): void {
    this.showChangePassword = false;
    this.form.patchValue({
      fullName: employee.name ?? '',
      email: employee.email ?? '',
      assignedRole: employee.role ?? null,
      accountStatus: employee.status ?? 'Active',
      warehouseAccess: employee.warehouseAccess ?? [],
    });
    // In edit mode, password fields are optional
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
        warehouseAccess: [[]],
        accountStatus: ['Active', Validators.required],
      },
      { validators: passwordMatchValidator },
    );
  }
}
