import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService, MessageService } from 'primeng/api';
import { InputNumberModule } from 'primeng/inputnumber';
import { SupplierApiService } from '../../../../suppliers/services/supplier-api';
import { CreateSupplierRequest, UpdateSupplierRequest } from '@pentacore/validators';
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
      phoneNumber: [null, Validators.required],
      email: ['', Validators.email],
      address: this.fb.group({
        addressLine: [''],
        country: [null],
        city: [null],
        province: [null],
      }),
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
          phoneNumber: supplier.phoneNumber,
          email: supplier.email,
          ...(supplier.address ? {
            address: {
              addressLine: supplier.address.addressLine ?? '',
              country: supplier.address.countryId ?? null,
              city: supplier.address.cityId ?? null,
              province: supplier.address.provinceId ?? null,
            },
          } : {}),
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
      const addr = formValue.address;
      const payload: UpdateSupplierRequest = {
        name: formValue.name,
        phoneNumber: formValue.phoneNumber?.toString(),
        email: formValue.email || undefined,
        address: addr?.addressLine ? {
          addressLine: addr.addressLine,
          country: Number(addr.country),
          city: Number(addr.city),
          province: Number(addr.province),
        } : undefined,
      };

      this.supplierApi.update(this.supplierId, payload).subscribe({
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
      const addr = formValue.address;
      const payload: CreateSupplierRequest = {
        name: formValue.name,
        phoneNumber: formValue.phoneNumber?.toString(),
        email: formValue.email || undefined,
        address: addr?.addressLine ? {
          addressLine: addr.addressLine,
          country: Number(addr.country),
          city: Number(addr.city),
          province: Number(addr.province),
        } : undefined,
      };

      this.supplierApi.create(payload).subscribe({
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
