import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  FormBuilder,
  FormGroup,
  Validators,
  ReactiveFormsModule,
  FormsModule,
} from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { FileUploadModule } from 'primeng/fileupload';

import { TooltipModule } from 'primeng/tooltip';
import { DividerModule } from 'primeng/divider';
import { ConfirmDialogModule } from 'primeng/confirmdialog';

import { ConfirmationService } from 'primeng/api';
import { TableModule } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';

export interface ProductVariation {
  id: number;
  image: string | null;
  thickness: string;
  faces: string;
  sku: string;
  isDefault: boolean;
  sellingPrice: number | null;
  costPrice: number | null;
}

@Component({
  selector: 'app-create-product',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
    SelectModule,
    FileUploadModule,

    TooltipModule,
    DividerModule,
    ConfirmDialogModule,
    TableModule,
    DialogModule,
    ToastModule,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './create-product.html',
  styleUrl: './create-product.scss',
})
export class CreateProduct implements OnInit {
  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  isEditMode = false;
  productId: string | null = null;
  showCreatedDialog = false;
  variations: ProductVariation[] = [];
  private nextId = 10;

  form!: FormGroup;

  submitted = false;

  readonly categories = [
    { label: 'Plywood', value: 'plywood' },
    { label: 'Lumber', value: 'lumber' },
    { label: 'Edgeband', value: 'edgeband' },
    { label: 'Hardware', value: 'hardware' },
  ];

  readonly thicknessOptions = [
    { label: '3mm', value: '3mm' },
    { label: '6mm', value: '6mm' },
    { label: '9mm', value: '9mm' },
    { label: '12mm', value: '12mm' },
    { label: '15mm', value: '15mm' },
    { label: '18mm', value: '18mm' },
    { label: '25mm', value: '25mm' },
  ];

  readonly facesOptions = [
    { label: '1', value: '1' },
    { label: '2', value: '2' },
    { label: '3', value: '3' },
    { label: '4', value: '4' },
  ];

  subcategories: { label: string; value: string }[] = [];

  private readonly subcategoryMap: Record<string, { label: string; value: string }[]> = {
    plywood: [
      { label: 'Woodgrain', value: 'woodgrain' },
      { label: 'Plain', value: 'plain' },
      { label: 'Marine', value: 'marine' },
    ],
    lumber: [
      { label: 'Softwood', value: 'softwood' },
      { label: 'Hardwood', value: 'hardwood' },
    ],
    edgeband: [{ label: 'PVC', value: 'pvc' }],
    hardware: [
      { label: 'Hinges', value: 'hinges' },
      { label: 'Slides', value: 'slides' },
    ],
  };

  ngOnInit(): void {
    this.isEditMode = this.route.snapshot.queryParamMap.get('mode') === 'edit';
    this.productId = this.route.snapshot.queryParamMap.get('id');

    this.form = this.fb.group({
      productName: ['', [Validators.required, Validators.minLength(2)]],
      category: [null, Validators.required],
      subcategory: [null],
    });

    // Restore state when navigating back from Page 2
    const state = history.state as {
      productName?: string;
      category?: { label: string; value: string } | null;
      subcategory?: { label: string; value: string } | null;
      variations?: ProductVariation[];
    };

    if (state?.variations?.length) {
      this.form.patchValue({
        productName: state.productName ?? '',
        category: state.category ?? null,
        subcategory: state.subcategory ?? null,
      });
      this.variations = state.variations;
      if (state.category) {
        this.subcategories = this.subcategoryMap[state.category.value] ?? [];
      }
    } else {
      this.variations = this.defaultVariations();
    }
  }

  isInvalid(field: string): boolean {
    const control = this.form.get(field);
    return !!control && control.invalid && control.touched;
  }

  private defaultVariations(): ProductVariation[] {
    return [
      {
        id: 1,
        image: null,
        thickness: '',
        faces: '',
        sku: 'MP1-OAK-18MM-SINGLE',
        isDefault: false,
        sellingPrice: null,
        costPrice: null,
      },
      {
        id: 2,
        image: null,
        thickness: '',
        faces: '',
        sku: 'MP1-OAK-18MM-SINGLE',
        isDefault: true,
        sellingPrice: null,
        costPrice: null,
      },
    ];
  }

  onCategoryChange(): void {
    this.form.get('subcategory')?.reset(null);
    const selected = this.form.get('category')?.value;
    this.subcategories = selected ? (this.subcategoryMap[selected.value] ?? []) : [];
  }

  addVariation(): void {
    this.variations.push({
      id: this.nextId++,
      image: null,
      thickness: '',
      faces: '',
      sku: '',
      isDefault: false,
      sellingPrice: null,
      costPrice: null,
    });
  }

  removeVariation(id: number): void {
    const idx = this.variations.findIndex(v => v.id === id);
    if (idx === -1) return;
    const wasDefault = this.variations[idx].isDefault;
    this.variations.splice(idx, 1);
    if (wasDefault && this.variations.length) {
      this.variations[0].isDefault = true;
    }
  }

  setAsDefault(id: number): void {
    this.variations.forEach(v => (v.isDefault = v.id === id));
  }

  onImageUpload(event: { files: File[] }, variation: ProductVariation): void {
    const file = event.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e: ProgressEvent<FileReader>) => {
      variation.image = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  }

  onCreateAndContinue(): void {
    this.submitted = true; // ← add this
    this.form.markAllAsTouched();
    if (this.form.invalid || this.variations.length === 0) return;

    this.showCreatedDialog = true;
  }

  onCreatedYes(): void {
    this.showCreatedDialog = false;
    const { productName, category, subcategory } = this.form.value;
    this.router.navigate(['create/details'], {
      relativeTo: this.route.parent,
      queryParams: this.isEditMode ? { id: this.productId, mode: 'edit' } : {},
      state: {
        productName,
        category,
        subcategory,
        variations: this.variations,
      },
    });
  }

  onCreatedNo(): void {
    this.showCreatedDialog = false;
    this.router.navigate(['/product'], { queryParams: { toast: 'created' } });
  }

  onCancel(): void {
    this.confirmationService.confirm({
      header: this.isEditMode ? 'Discard Changes' : 'Cancel Creation',
      message: this.isEditMode
        ? 'Are you sure you want to cancel? All unsaved changes will be lost.'
        : 'Are you sure you want to cancel? The product will not be created.',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, discard',
      rejectLabel: 'Keep editing',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.form.reset();
        this.variations = this.defaultVariations();
        this.router.navigate(['/product']);
      },
    });
  }
}
