// import { Title } from '@angular/platform-browser';
// import { Component, inject, OnInit } from '@angular/core';
// import { HttpErrorResponse } from '@angular/common/http';
// import { CommonModule } from '@angular/common';
// import {
//   FormBuilder,
//   FormGroup,
//   ReactiveFormsModule,
//   Validators,
// } from '@angular/forms';
// import { ActivatedRoute, Router } from '@angular/router';
// import { ButtonModule } from 'primeng/button';
// import { InputTextModule } from 'primeng/inputtext';
// import { ConfirmDialogModule } from 'primeng/confirmdialog';
// import { ConfirmationService, MessageService } from 'primeng/api';
// import { SelectModule } from 'primeng/select';
// import { SupplierApiService } from '../../services/supplier-api';
// import {CreateSupplierRequestRaw, UpdateSupplierRequest} from '@pentacore/validators';
// import { AddressApiService } from '../../../../shared/services/address-api';
// import { AuthService } from '../../../../core/services/auth-service';
// import { Country, Psgc, PsgcCityMunicipality } from '@pentacore/models';
//
// @Component({
//   selector: 'app-create-suppliers-page',
//   standalone: true,
//   imports: [
//     CommonModule,
//     ReactiveFormsModule,
//     ButtonModule,
//     InputTextModule,
//     ConfirmDialogModule,
//     SelectModule,
//   ],
//   providers: [ConfirmationService, MessageService],
//   templateUrl: './create-suppliers-page.html',
//   styleUrl: './create-suppliers-page.scss',
// })
// export class CreateSuppliersPage implements OnInit {
//   private titleService = inject(Title);
//
//   private confirmationService = inject(ConfirmationService);
//   private messageService = inject(MessageService);
//   private fb = inject(FormBuilder);
//   private router = inject(Router);
//   private route = inject(ActivatedRoute);
//   private supplierApi = inject(SupplierApiService);
//   private addressApi = inject(AddressApiService);
//   private authService = inject(AuthService);
//
//   isEditMode = false;
//   supplierId: string | null = null;
//   supplierForm!: FormGroup;
//   isSubmitting = false;
//
//   countries: Country[] = [];
//   provinces: Psgc[] = [];
//   cities: PsgcCityMunicipality[] = [];
//
//   ngOnInit(): void {
//     this.titleService.setTitle('Create Supplier | Pentacore');
//     this.supplierId = this.route.snapshot.queryParamMap.get('id');
//     this.isEditMode = this.route.snapshot.queryParamMap.get('mode') === 'edit';
//
//     this.supplierForm = this.fb.group({
//       name: ['', Validators.required],
//       phone: [''],
//       email: ['', [Validators.email]],
//       address: this.fb.group({
//         country: [{ value: null, disabled: false }],
//         province: [{ value: null, disabled: true }],
//         city: [{ value: null, disabled: true }],
//         addressLine: [''],
//       }),
//     });
//
//     // Optionally make address fields required if the user starts filling them out
//     this.supplierForm.get('address')?.valueChanges.subscribe((addr) => {
//       const hasValue = addr.country || addr.city || addr.province || addr.addressLine;
//       const addrGroup = this.supplierForm.get('address') as FormGroup;
//
//       for (const key of Object.keys(addrGroup.controls)) {
//         const control = addrGroup.get(key);
//         if (hasValue) {
//           control?.setValidators(Validators.required);
//         } else {
//           control?.clearValidators();
//         }
//         control?.updateValueAndValidity({ emitEvent: false });
//       }
//     });
//
//     this.loadCountries();
//
//     if (this.isEditMode && this.supplierId) {
//       this.loadSupplier(this.supplierId);
//     }
//   }
//
//   loadCountries(): void {
//     this.addressApi.getCountries().subscribe({
//       next: (data: Country[]) => (this.countries = data),
//       error: (err: unknown) => console.error('Failed to load countries', err),
//     });
//   }
//
//   onCountryChange(countryId: number | null): void {
//     const addressGroup = this.supplierForm.get('address') as FormGroup;
//     // Reset city and province
//     addressGroup.patchValue({ city: null, province: null });
//     addressGroup.get('city')?.disable();
//     addressGroup.get('province')?.disable();
//     this.cities = [];
//     this.provinces = [];
//
//     if (countryId) {
//       this.addressApi.getProvinces().subscribe({
//         next: (data: Psgc[]) => {
//           this.provinces = data;
//           addressGroup.get('province')?.enable();
//         },
//         error: (err: unknown) => console.error('Failed to load provinces', err),
//       });
//     }
//   }
//
//   onProvinceChange(provinceCode: string | null): void {
//     const addressGroup = this.supplierForm.get('address') as FormGroup;
//     // Reset city
//     addressGroup.patchValue({ city: null });
//     addressGroup.get('city')?.disable();
//     this.cities = [];
//
//     if (provinceCode) {
//       this.addressApi.getCitiesMunicipalities(provinceCode).subscribe({
//         next: (data: PsgcCityMunicipality[]) => {
//           this.cities = data;
//           addressGroup.get('city')?.enable();
//         },
//         error: (err: unknown) => console.error('Failed to load cities', err),
//       });
//     }
//   }
//
//   loadSupplier(id: string): void {
//     this.supplierApi.get(id).subscribe({
//       next: (supplier) => {
//         this.supplierForm.patchValue({
//           name: supplier.name,
//           phone: supplier.phoneNumber || '',
//           email: supplier.email || '',
//         });
//       },
//       error: () => {
//         this.messageService.add({
//           severity: 'error',
//           summary: 'Error',
//           detail: 'Failed to load supplier details.',
//         });
//       },
//     });
//   }
//
//   onSubmit(): void {
//     if (this.supplierForm.invalid) {
//       this.supplierForm.markAllAsTouched();
//       return;
//     }
//
//     this.isSubmitting = true;
//     const formValue = this.supplierForm.value;
//
//     const payload: CreateSupplierRequestRaw = {
//       name: formValue.name,
//       email: formValue.email || undefined,
//       phone_number: formValue.phone || undefined,
//       address: undefined,
//     };
//
//     // Check if address explicitly has values before attaching
//     const addr = formValue.address;
//     if (addr && addr.country && addr.city && addr.province && addr.addressLine) {
//       const selectedCity = this.cities.find((c) => c.name === addr.city);
//       const selectedProvince = this.provinces.find((p) => p.code === addr.province);
//       payload.address = {
//         userId: this.authService.currentUser()?.id ?? '',
//         countryId: addr.country,
//         cityMunicipality: addr.city,
//         cityMunicipalityCode: selectedCity?.code,
//         province: selectedProvince?.name ?? addr.province,
//         provinceCode: addr.province,
//         addressLine: addr.addressLine,
//       };
//     }
//
//     if (this.isEditMode && this.supplierId) {
//       this.supplierApi.update(this.supplierId, payload as UpdateSupplierRequest).subscribe({
//         next: () => {
//           this.messageService.add({
//             severity: 'success',
//             summary: 'Success',
//             detail: 'Supplier updated successfully',
//           });
//           this.router.navigate(['/receiving/suppliers']);
//         },
//         error: (err: HttpErrorResponse) => {
//           this.isSubmitting = false;
//           const detail =
//             typeof err.error?.message === 'string'
//               ? err.error.message
//               : typeof err.error === 'string'
//                 ? err.error
//                 : 'Failed to update supplier.';
//           this.messageService.add({
//             severity: 'error',
//             summary: 'Error',
//             detail,
//           });
//         },
//       });
//     } else {
//       this.supplierApi.create(payload).subscribe({
//         next: () => {
//           this.messageService.add({
//             severity: 'success',
//             summary: 'Success',
//             detail: 'Supplier created successfully',
//           });
//           this.router.navigate(['/receiving/suppliers']);
//         },
//         error: (err: HttpErrorResponse) => {
//           this.isSubmitting = false;
//           const detail =
//             typeof err.error?.message === 'string'
//               ? err.error.message
//               : typeof err.error === 'string'
//                 ? err.error
//                 : 'Failed to create supplier.';
//           this.messageService.add({
//             severity: 'error',
//             summary: 'Error',
//             detail,
//           });
//         },
//       });
//     }
//   }
//
//   onCancel(): void {
//     if (this.supplierForm.dirty) {
//       this.confirmationService.confirm({
//         message: 'Are you sure you want to cancel? All unsaved changes will be lost.',
//         header: 'Discard Changes',
//         icon: 'pi pi-exclamation-triangle',
//         acceptLabel: 'Yes, discard',
//         rejectLabel: 'Keep editing',
//         acceptButtonStyleClass: 'p-button-danger',
//         rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
//         accept: () => {
//           this.router.navigate(['/receiving/suppliers']);
//         },
//       });
//     } else {
//       this.router.navigate(['/receiving/suppliers']);
//     }
//   }
// }
