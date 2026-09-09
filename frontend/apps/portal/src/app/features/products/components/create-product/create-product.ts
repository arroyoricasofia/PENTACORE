import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, of } from 'rxjs';
import { debounceTime, distinctUntilChanged, switchMap, finalize } from 'rxjs/operators';

import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { TooltipModule } from 'primeng/tooltip';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { TableModule } from 'primeng/table';
import { DialogModule } from 'primeng/dialog';
import { ToastModule } from 'primeng/toast';
import { MessageModule } from 'primeng/message';
import { MessageService } from 'primeng/api';
import { CategoriesApiService } from '../../../categories/services/categories-api';
import { ProductApiService } from '../../services/product-api';
import { Category, SubCategory, Attribute, ProductType } from '@pentacore/models';
import { ProductCreateRequest } from '@pentacore/validators';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

export interface ProductVariation {
  id: number;
  attrValues: Record<number, number>; // attributeId -> attributeValueId
}

@Component({
  selector: 'app-create-product',
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
    SelectModule,
    TooltipModule,
    ConfirmDialogModule,
    TableModule,
    DialogModule,
    ToastModule,
    MessageModule,
  ],
  providers: [MessageService],
  templateUrl: './create-product.html',
  styleUrl: './create-product.scss',
})
export class CreateProduct implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private categoriesApi = inject(CategoriesApiService);
  private productApi = inject(ProductApiService);
  private cdr = inject(ChangeDetectorRef);

  isEditMode = false;
  productId: string | null = null;
  isSubmitting = false;
  creationErrorMessage: string | null = null;

  // Name uniqueness validation
  productExists = false;
  isCheckingName = false;
  private nameChange$ = new Subject<string>();

  showCreatedDialog = false;

  productName = '';
  selectedType = ProductType.FAST;
  selectedCategory: Category | null = null;
  previousCategory: Category | null = null;
  selectedSubcategory: SubCategory | null = null;
  variations: ProductVariation[] = [];
  private nextId = 10;

  categories: Category[] = [];
  subcategories: SubCategory[] = [];
  categoryAttributes: Attribute[] = [];

  readonly productTypeOptions = [
    { label: 'Regular Stock', value: ProductType.FAST },
    { label: 'For Order', value: ProductType.SLOW },
  ];

  // Options map for attribute selects: attributeId -> { label, value }[]
  attrOptionsMap: Record<number, { label: string; value: number }[]> = {};

  isAddingVariation = false;
  editingVariationId: number | null = null;

  addDraft: Record<number, number | undefined> = {};
  editDraft: { attrValues: Record<number, number> } = { attrValues: {} };
  private originalAttrValues: Record<number, number> = {};

  ngOnInit(): void {
    this.titleService.setTitle(`Create Product | ${this.brandThemeService.companyName()}`);
    this.isEditMode = this.route.snapshot.queryParamMap.get('mode') === 'edit';
    this.productId = this.route.snapshot.queryParamMap.get('id');

    // Subscribe to name changes for uniqueness check
    this.nameChange$
      .pipe(
        debounceTime(500),
        distinctUntilChanged(),
        switchMap(name => {
          if (!name.trim()) {
            this.productExists = false;
            return of({ products: [] });
          }

          this.isCheckingName = true;
          this.cdr.detectChanges();

          return this.productApi.getAll({ query: name.trim() }).pipe(
            finalize(() => {
              this.isCheckingName = false;
              this.cdr.detectChanges();
            })
          );
        })
      )
      .subscribe(({ products }) => {
        const nameToCheck = this.productName.trim().toLowerCase();
        this.productExists = products.some(p => p.name.toLowerCase() === nameToCheck);
        this.cdr.detectChanges();
      });

    // Fetch categories
    this.categoriesApi.getAll().subscribe({
      next: (categories: Category[]) => {
        this.categories = categories;

        const state = history.state as {
          productName?: string;
          type?: ProductType;
          category?: Category | null;
          subcategory?: SubCategory | null;
          variations?: ProductVariation[];
        };

        if (state?.variations?.length) {
          this.productName = state.productName ?? '';
          this.selectedType = state.type ?? ProductType.FAST;
          this.selectedCategory = state.category ?? null;
          this.previousCategory = this.selectedCategory;
          this.selectedSubcategory = state.subcategory ?? null;
          this.variations = state.variations;
          if (this.selectedCategory) {
            this.loadCategoryData(false);
          }
        } else {
          this.variations = this.defaultVariations();
        }

        this.cdr.detectChanges();
      },
      error: (err: unknown) => {
        console.error('Failed to fetch categories:', err);
      },
    });
  }

  onNameChange(name: string): void {
    this.productExists = false; // Reset error immediately while typing
    this.creationErrorMessage = null; // Reset general error too
    this.nameChange$.next(name);
  }

  private defaultVariations(): ProductVariation[] {
    return [];
  }

  onCategoryChange(resetSubcategory = true): void {
    if (this.variations.length > 0 && this.selectedCategory !== this.previousCategory) {
      this.confirmationService.confirm({
        message:
          'Changing the category will remove all existing variations. Are you sure you want to proceed?',
        header: 'Confirm Category Change',
        icon: 'pi pi-exclamation-triangle',
        accept: () => {
          this.variations = [];
          this.originalAttrValues = {};
          this.editDraft = { attrValues: {} };
          this.addDraft = {};
          this.editingVariationId = null;
          this.isAddingVariation = false;

          this.previousCategory = this.selectedCategory;
          this.loadCategoryData(resetSubcategory);
        },
        reject: () => {
          this.selectedCategory = this.previousCategory;
        },
      });
      return;
    }

    this.previousCategory = this.selectedCategory;
    this.loadCategoryData(resetSubcategory);
  }

  private loadCategoryData(resetSubcategory = true): void {
    if (resetSubcategory) {
      this.selectedSubcategory = null;
    }
    this.subcategories = [];
    if (!this.selectedCategory) {
      this.categoryAttributes = [];
      this.attrOptionsMap = {};
      return;
    }

    this.categoriesApi.get(this.selectedCategory.id).subscribe({
      next: (category: Category) => {
        this.subcategories = category.subCategories ?? [];
        this.categoryAttributes = category.attributes ?? [];

        // Build option map
        for (const attr of this.categoryAttributes) {
          this.attrOptionsMap[attr.id] = (attr.values ?? []).map(v => ({
            label: v.value,
            value: v.id,
          }));
        }

        this.cdr.detectChanges();
      },
      error: (err: unknown) => {
        console.error('Failed to fetch category details:', err);
      },
    });
  }

  addVariation(): void {
    this.isAddingVariation = true;
    this.addDraft = {};
  }

  cancelAddVariation(): void {
    this.isAddingVariation = false;
    this.addDraft = {};
  }

  isAddComplete(): boolean {
    return this.categoryAttributes.every(attr => this.addDraft[attr.id] !== undefined);
  }

  isAddDuplicate(): boolean {
    if (!this.isAddComplete()) return false;
    return this.variations.some(v =>
      this.categoryAttributes.every(attr => v.attrValues[attr.id] === this.addDraft[attr.id])
    );
  }

  saveAddVariation(): void {
    if (!this.isAddComplete() || this.isAddDuplicate()) return;

    // Convert draft to numeric Record
    const attrValues: Record<number, number> = {};
    for (const attr of this.categoryAttributes) {
      if (this.addDraft[attr.id] !== undefined) {
        attrValues[attr.id] = this.addDraft[attr.id] as number;
      }
    }

    this.variations.push({
      id: this.nextId++,
      attrValues,
    });
    this.isAddingVariation = false;
    this.addDraft = {};
  }

  startEditVariation(variant: ProductVariation): void {
    this.editingVariationId = variant.id;
    this.originalAttrValues = { ...variant.attrValues };
    this.editDraft = { attrValues: { ...variant.attrValues } };
    this.isAddingVariation = false;
  }

  cancelEditVariation(): void {
    this.editingVariationId = null;
    this.editDraft = { attrValues: {} };
    this.originalAttrValues = {};
  }

  isEditDirty(): boolean {
    const draft = this.editDraft.attrValues;
    for (const key of Object.keys(this.originalAttrValues)) {
      if (draft[+key] !== this.originalAttrValues[+key]) return true;
    }
    return false;
  }

  isEditDuplicate(): boolean {
    return this.variations.some(v => {
      if (v.id === this.editingVariationId) return false;
      return this.categoryAttributes.every(
        attr => v.attrValues[attr.id] === this.editDraft.attrValues[attr.id]
      );
    });
  }

  saveEditVariation(variant: ProductVariation): void {
    if (!this.isEditDirty() || this.isEditDuplicate()) return;

    variant.attrValues = { ...this.editDraft.attrValues };

    this.editingVariationId = null;
    this.editDraft = { attrValues: {} };
    this.originalAttrValues = {};
  }

  removeVariation(id: number): void {
    this.variations = this.variations.filter(v => v.id !== id);
  }

  // Map the attrValue IDs to their string labels for display in the table
  getAttributeLabel(attrId: number, valId: number): string {
    const opts = this.attrOptionsMap[attrId] ?? [];
    const found = opts.find(o => o.value === valId);
    return found ? found.label : String(valId);
  }

  isInvalidForSubmit(): boolean {
    const allVariationsComplete = this.variations.every(v =>
      this.categoryAttributes.every(attr => v.attrValues[attr.id] !== undefined)
    );

    const requiresVariations = this.categoryAttributes.length > 0;
    const hasNoVariations = this.variations.length === 0;

    return (
      !this.productName.trim() ||
      this.productExists ||
      this.isCheckingName ||
      !this.selectedCategory ||
      (requiresVariations && hasNoVariations) ||
      !allVariationsComplete ||
      this.isAddingVariation ||
      this.editingVariationId !== null
    );
  }

  onCreateAndContinue(): void {
    if (this.isInvalidForSubmit()) return;

    setTimeout(() => {
      this.isSubmitting = true;
      this.cdr.detectChanges();
    });

    const payload: ProductCreateRequest = {
      name: this.productName.trim(),
      categoryId: this.selectedCategory!.id,
      type: this.selectedType,
      subCategoryId: this.selectedSubcategory?.id,
      variations:
        this.categoryAttributes.length === 0
          ? [[]]
          : this.variations.map(v => Object.values(v.attrValues) as number[]),
    };

    this.isSubmitting = true;
    this.creationErrorMessage = null;

    if (this.isEditMode && this.productId) {
      // Logic for editing goes here (not built yet)
      setTimeout(() => {
        this.isSubmitting = false;
        this.showCreatedDialog = true;
        this.cdr.detectChanges();
      });
    } else {
      this.productApi.create(payload).subscribe({
        next: product => {
          setTimeout(() => {
            this.isSubmitting = false;
            this.messageService.add({
              severity: 'success',
              summary: 'Created',
              detail: 'Product created successfully.',
            });
            this.router.navigate(['/product', product.slug, 'details']);
            this.cdr.detectChanges();
          });
        },
        error: err => {
          setTimeout(() => {
            this.isSubmitting = false;
            this.creationErrorMessage =
              err.error?.message || err.message || 'Failed to create product';
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: this.creationErrorMessage!,
            });
            this.cdr.detectChanges();
          });
          console.error(err);
        },
      });
    }
  }

  /** "Yes, Proceed" — navigate to Details, passing the saved data */
  onCreatedYes(): void {
    this.showCreatedDialog = false;
    this.router.navigate(['create/details'], {
      relativeTo: this.route.parent,
      queryParams: { id: this.productId, mode: 'edit' },
    });
  }

  onCreatedNo(): void {
    this.showCreatedDialog = false;
    this.router.navigate(['/product'], { queryParams: { toast: 'created' } });
  }

  onCancel(): void {
    this.confirmationService.confirm({
      message: this.isEditMode
        ? 'Are you sure you want to cancel? All unsaved changes will be lost.'
        : 'Are you sure you want to cancel? The product will not be created.',
      header: this.isEditMode ? 'Discard Changes' : 'Cancel Creation',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, discard',
      rejectLabel: 'Keep editing',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.productName = '';
        this.selectedType = ProductType.FAST;
        this.selectedCategory = null;
        this.selectedSubcategory = null;
        this.variations = this.defaultVariations();
        this.router.navigate(['/product']);
      },
    });
  }
}
