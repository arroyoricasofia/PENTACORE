import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { ToastModule } from 'primeng/toast';
import { MessageModule } from 'primeng/message';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MessageService, ConfirmationService } from 'primeng/api';
import { GuestCustomersApiService } from '../../services/guest-customers-api';
import { GuestCustomerIndexResponse, User } from '@pentacore/models';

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
    MessageModule,
    ConfirmDialogModule,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './create-customer.html',
  styleUrl: './create-customer.scss',
})
export class CreateCustomer {

  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() customerCreated = new EventEmitter<GuestCustomerIndexResponse>();

  private fb = inject(FormBuilder);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  private guestApi = inject(GuestCustomersApiService);

  form: FormGroup = this.fb.group({
    firstName: ['', [Validators.required, Validators.minLength(2)]],
    lastName: ['', [Validators.required, Validators.minLength(2)]],
    companyName: [''],
    emailAddress: ['', [Validators.email]],
    contactNo: ['', [Validators.pattern(/^[0-9]{10,11}$/)]],
  });
  
  errorMessage = signal<string | null>(null);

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
      if (field === 'contactNo') return 'Enter a valid 10-11 digit phone number.';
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
    this.errorMessage.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const val = this.form.value;
    
    // Explicitly handle empty strings to avoid Zod email validation errors
    const email = val.emailAddress && val.emailAddress.trim() !== '' ? val.emailAddress : undefined;

    this.guestApi.create({
      firstName: val.firstName,
      lastName: val.lastName,
      email: email,
      contactNo: val.contactNo || undefined,
      companyName: val.companyName || undefined,
    }).subscribe({
      next: (user: User) => {
        // response is already unwrapped by apiResponseInterceptor
        
        this.visible = false;
        this.visibleChange.emit(false);
        this.messageService.add({
          severity: 'success',
          summary: 'Customer Created',
          detail: `${user.firstName || ''} ${user.lastName || ''} has been created successfully.`,
          life: 4000,
        });
        
        this.customerCreated.emit({
          id: user.id,
          firstName: user.firstName || '',
          lastName: user.lastName || '',
          email: user.email,
          contactNo: user.contactNo
        });
        
        this.resetForm();
      },
      error: (err) => {
        console.error('Failed to create guest customer. Full error object:', err);
        console.error('Error status:', err.status);
        console.error('Error message:', err.message);
        console.error('Error body:', err.error);
        
        const errorMessage = err.error?.message || err.message || 'Failed to create customer.';
        this.errorMessage.set(errorMessage);
        
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: errorMessage,
          life: 6000,
        });
      }
    });
  }

  resetForm() {
    this.form.reset();
  }
}
