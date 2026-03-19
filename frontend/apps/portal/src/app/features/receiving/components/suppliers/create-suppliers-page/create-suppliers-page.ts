import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService, MessageService } from 'primeng/api';
import { InputNumberModule } from 'primeng/inputnumber';
import { SupplierApiService, CreateSupplierRequestRaw, UpdateSupplierRequestRaw } from '../../../../suppliers/services/supplier-api';
import { Supplier } from '@pentacore/models';
import { ToastModule } from 'primeng/toast';

@Component({
  selector: 'app-create-suppliers-page',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    InputTextModule,
    ConfirmDialogModule,
    InputNumberModule,
    ToastModule,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './create-suppliers-page.html',
  styleUrl: './create-suppliers-page.scss',
})
export class CreateSuppliersPage implements OnInit {
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private supplierApi = inject(SupplierApiService);

  isEditMode = false;
  supplierId: string | null = null;
  isSubmitting = false;
  isLoading = false;

  supplierForm!: FormGroup;

  ngOnInit(): void {
    this.supplierId = this.route.snapshot.queryParamMap.get('id');
    this.isEditMode = this.route.snapshot.queryParamMap.get('mode') === 'edit';

    this.supplierForm = this.fb.group({
      name: ['', Validators.required],
      phone_number: [null, Validators.required],
      email: ['', Validators.email],
    });

    if (this.isEditMode && this.supplierId) {
      this.loadSupplier();
    }
  }

  loadSupplier(): void {
    this.isLoading = true;
    this.supplierApi.get(this.supplierId!).subscribe({
      next: (supplier: Supplier) => {
        this.supplierForm.patchValue({
          name: supplier.name,
          phone_number: supplier.phoneNumber,
          email: supplier.email,
        });
        this.isLoading = false;
      },
      error: () => {
        this.isLoading = false;
        this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to load supplier details.' });
      }
    });
  }

  onSubmit(): void {
    if (this.supplierForm.invalid) {
      this.supplierForm.markAllAsTouched();
      return;
    }

    this.isSubmitting = true;
    const formValue = this.supplierForm.value;

    if (this.isEditMode && this.supplierId) {
      const payload: any = {
        name: formValue.name,
        phone_number: formValue.phone_number?.toString(),
        email: formValue.email || undefined,
        address: undefined,
      };

      this.supplierApi.update(this.supplierId, payload as UpdateSupplierRequestRaw).subscribe({
        next: () => {
          this.isSubmitting = false;
          this.router.navigate(['/receiving/suppliers'], { queryParams: { toast: 'updated' } });
        },
        error: () => {
          this.isSubmitting = false;
          this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to update supplier.' });
        }
      });
    } else {
      const payload: any = {
        name: formValue.name,
        phone_number: formValue.phone_number?.toString(),
        email: formValue.email || '',
        address: { addressLine: '', country: 0, city: 0, province: 0 },
      };

      this.supplierApi.create(payload as CreateSupplierRequestRaw).subscribe({
        next: () => {
          this.isSubmitting = false;
          this.router.navigate(['/receiving/suppliers'], { queryParams: { toast: 'created' } });
        },
        error: () => {
          this.isSubmitting = false;
          this.messageService.add({ severity: 'error', summary: 'Error', detail: 'Failed to create supplier.' });
        }
      });
    }
  }

  onCancel(): void {
    this.confirmationService.confirm({
      message: 'Are you sure you want to cancel? All unsaved changes will be lost.',
      header: 'Discard Changes',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, discard',
      rejectLabel: 'Keep editing',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.router.navigate(['/receiving/suppliers']);
      },
    });
  }
}
