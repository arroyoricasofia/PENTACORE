import { Title } from '@angular/platform-browser';
import { Component, EventEmitter, Input, Output, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MessageService, ConfirmationService } from 'primeng/api';

@Component({
  selector: 'app-create-customer',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    DialogModule,
    ButtonModule,
    InputTextModule,
    ToastModule,
    ConfirmDialogModule,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './create-customer.html',
  styleUrl: './create-customer.scss',
})
export class CreateCustomer implements OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Create Customer | Pentacore');
  }

  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();

  private fb = inject(FormBuilder);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);

  form: FormGroup = this.fb.group({
    customerName: ['', [Validators.required, Validators.minLength(2)]],
    companyName: [''],
    emailAddress: ['', [Validators.required, Validators.email]],
    phoneNumber: ['', [Validators.required, Validators.pattern(/^[0-9]{10,11}$/)]],
    facebook: [''],
    linkedin: [''],
    website: ['', [Validators.pattern(/^(https?:\/\/)?([\w-]+\.)+[\w]{2,}(\/.*)?$/)]],
  });

  get f() {
    return this.form.controls;
  }

  isInvalid(field: string): boolean {
    const control = this.form.get(field);
    return !!(control && control.invalid && control.touched);
  }

  getError(field: string): string {
    const control = this.form.get(field);
    if (!control || !control.errors || !control.touched) return '';

    if (control.errors['required']) return 'This field is required.';
    if (control.errors['email']) return 'Enter a valid email address.';
    if (control.errors['minlength'])
      return `Minimum ${control.errors['minlength'].requiredLength} characters required.`;
    if (control.errors['pattern']) {
      if (field === 'phoneNumber') return 'Enter a valid 10-11 digit phone number.';
      if (field === 'website') return 'Enter a valid URL (e.g. https://example.com).';
    }
    return 'Invalid value.';
  }

  cancel() {
    this.confirmationService.confirm({
      message: 'Are you sure you want to cancel? All entered information will be lost.',
      header: 'Discard Changes?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, discard',
      rejectLabel: 'Keep editing',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.resetForm();
        this.visible = false;
        this.visibleChange.emit(false);
      },
    });
  }

  createCustomer() {
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    this.visible = false;
    this.visibleChange.emit(false);
    this.messageService.add({
      severity: 'success',
      summary: 'Customer Created',
      detail: `${this.form.value.customerName} has been created successfully.`,
      life: 4000,
    });
    this.resetForm();
  }

  resetForm() {
    this.form.reset();
  }
}
