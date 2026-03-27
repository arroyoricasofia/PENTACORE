import { Title } from '@angular/platform-browser';
import { Component, EventEmitter, inject, Input, OnChanges, Output, SimpleChanges, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ReactiveFormsModule,
  FormBuilder,
  FormGroup,
  Validators,
  AbstractControl,
  ValidationErrors,
} from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { PasswordModule } from 'primeng/password';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { RadioButtonModule } from 'primeng/radiobutton';
import { FormsModule } from '@angular/forms';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';

export interface EmployeeData {
  name?: string;
  email?: string;
  role?: string;
  status?: string;
}
export interface NewEmployeeForm {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
  assignedRole: string | null;
  warehouseAccess: string[];
  accountStatus: string;
}

function passwordMatchValidator(control: AbstractControl): ValidationErrors | null {
  const password = control.get('password');
  const confirm = control.get('confirmPassword');
  if (!password || !confirm) return null;
  return password.value !== confirm.value ? { passwordMismatch: true } : null;
}

@Component({
  selector: 'app-create-account-modal',
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    DialogModule,
    ButtonModule,
    InputTextModule,
    PasswordModule,
    SelectModule,
    CheckboxModule,
    RadioButtonModule,
    ConfirmDialogModule,
  ],
  providers: [ConfirmationService],
  templateUrl: './create-account-modal.html',
  styleUrl: './create-account-modal.scss',
})
export class CreateAccountModal implements OnChanges , OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Create Account | Pentacore');
  }

  @Input() visible = false;
  @Input() mode: 'create' | 'edit' = 'create';
  @Input() employeeData: EmployeeData | null = null;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() employeeCreated = new EventEmitter<NewEmployeeForm>();
  @Output() employeeUpdated = new EventEmitter<NewEmployeeForm>();

  roleOptions = [
    { label: 'Admin', value: 'Admin' },
    { label: 'Assistant Admin', value: 'Assistant Admin' },
    { label: 'Sales Manager', value: 'Sales Manager' },
    { label: 'Warehouse Operator', value: 'Warehouse Operator' },
    { label: 'Owner', value: 'Owner' },
    { label: 'System Admin', value: 'System Admin' },
  ];

  warehouseOptions = ['Warehouse A', 'Warehouse B', 'Warehouse C', 'Warehouse D'];

  private fb = inject(FormBuilder);
  private confirmationService = inject(ConfirmationService);

  form: FormGroup = this.buildForm();
  formSubmitted = false;

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible']?.currentValue === true) {
      this.form = this.buildForm();
      this.formSubmitted = false;

      if (this.mode === 'edit' && this.employeeData) {
        this.form.patchValue({
          fullName: this.employeeData.name ?? '',
          email: this.employeeData.email ?? '',
          assignedRole: this.employeeData.role ?? null,
          accountStatus: this.employeeData.status ?? 'Active',
        });
        // In edit mode, password is optional
        this.form.get('password')?.clearValidators();
        this.form.get('confirmPassword')?.clearValidators();
        this.form.get('password')?.updateValueAndValidity();
        this.form.get('confirmPassword')?.updateValueAndValidity();
      }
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
      { validators: passwordMatchValidator }
    );
  }

  get isEdit(): boolean {
    return this.mode === 'edit';
  }

  isInvalid(field: string): boolean {
    const control = this.form.get(field);
    return !!(control && control.invalid && this.formSubmitted);
  }

  isGroupInvalid(error: string): boolean {
    return !!(this.form.errors?.[error] && this.formSubmitted);
  }

  getError(field: string): string {
    const control = this.form.get(field);
    if (!control || !control.errors || !this.formSubmitted) return '';
    if (control.errors['required']) return 'This field is required.';
    if (control.errors['email']) return 'Enter a valid email address.';
    if (control.errors['minlength'])
      return `Minimum ${control.errors['minlength'].requiredLength} characters.`;
    return '';
  }

  onClose(): void {
    if (this.form.dirty) {
      this.confirmationService.confirm({
        message: 'You have unsaved changes. Are you sure you want to close?',
        header: 'Discard Changes',
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: 'Yes, Discard',
        rejectLabel: 'Cancel',
        acceptButtonStyleClass: 'p-button-danger',
        rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
        accept: () => {
          this.visible = false;
          this.visibleChange.emit(false);
          this.formSubmitted = false;
          this.form.reset({ accountStatus: 'Active', warehouseAccess: [] });
        },
      });
    } else {
      this.visible = false;
      this.visibleChange.emit(false);
      this.formSubmitted = false;
      this.form.reset({ accountStatus: 'Active', warehouseAccess: [] });
    }
  }

  onSubmit(): void {
    this.formSubmitted = true;
    if (this.form.invalid) return;

    const value = this.form.value as NewEmployeeForm;
    if (this.isEdit) {
      this.employeeUpdated.emit(value);
    } else {
      this.employeeCreated.emit(value);
    }
    this.onClose();
  }
}
