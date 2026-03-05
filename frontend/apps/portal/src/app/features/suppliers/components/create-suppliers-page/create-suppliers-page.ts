import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';

@Component({
  selector: 'app-create-suppliers-page',
  imports: [CommonModule, ReactiveFormsModule, ButtonModule, InputTextModule, ConfirmDialogModule],
  providers: [ConfirmationService],
  templateUrl: './create-suppliers-page.html',
  styleUrl: './create-suppliers-page.scss',
})
export class CreateSuppliersPage implements OnInit {
  private confirmationService = inject(ConfirmationService);
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  isEditMode = false;
  supplierId: string | null = null;

  supplierForm!: FormGroup;

  ngOnInit(): void {
    this.supplierId = this.route.snapshot.queryParamMap.get('id');
    this.isEditMode = this.route.snapshot.queryParamMap.get('mode') === 'edit';

    this.supplierForm = this.fb.group({
      name: ['', Validators.required],
      phone: [''],
      email: ['', Validators.email],
    });

    if (this.isEditMode && this.supplierId) {
      this.loadSupplier(); //this.supplierId
    }
  }

  loadSupplier(): void {
    // Replace with actual service call (id available via parameter):
    // this.supplierService.getById(id).subscribe(s => this.supplierForm.patchValue(s));
    this.supplierForm.patchValue({
      name: 'Acme Corp',
      phone: '555-123-4667',
      email: '',
    });
  }

  onSubmit(): void {
    if (this.supplierForm.invalid) return;
    if (this.isEditMode) {
      console.log('Update supplier:', this.supplierId, this.supplierForm.value);
    } else {
      console.log('Create supplier:', this.supplierForm.value);
    }
    this.router.navigate(['/receiving/suppliers']);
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
