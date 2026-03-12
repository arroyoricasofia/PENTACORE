import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { FloatLabelModule } from 'primeng/floatlabel';
import { InputTextModule } from 'primeng/inputtext';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { EditorModule } from 'primeng/editor';
import { TreeSelectModule } from 'primeng/treeselect';
import { DialogModule } from 'primeng/dialog';
import { ChipModule } from 'primeng/chip';
import { ActivatedRoute, Router } from '@angular/router';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { SkeletonModule } from 'primeng/skeleton';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { Measurement, ProductUnit } from '@pentacore/models';
import { CategoryCreateRequest } from '@pentacore/validators';
import { CategoriesApiService } from '../../services/categories-api';

const productUnitOptions = Object.entries(ProductUnit).map(([key, value]) => ({
  label: key.replace(/_/g, ' '),
  value: value,
}));

const measurementAbbreviations: Record<string, string> = {
  [Measurement.NONE]: '',
  [Measurement.METERS]: 'm',
  [Measurement.CENTIMETERS]: 'cm',
  [Measurement.MILLIMETERS]: 'mm',
  [Measurement.KILOMETERS]: 'km',
  [Measurement.FEET]: 'ft',
  [Measurement.INCHES]: 'in',
  [Measurement.YARDS]: 'yd',
  [Measurement.SQUARE_METERS]: 'sq m',
  [Measurement.SQUARE_CENTIMETERS]: 'sq cm',
  [Measurement.SQUARE_FEET]: 'sq ft',
  [Measurement.SQUARE_INCHES]: 'sq in',
  [Measurement.ACRES]: 'ac',
  [Measurement.HECTARES]: 'ha',
  [Measurement.KILOGRAMS]: 'kg',
  [Measurement.GRAMS]: 'g',
  [Measurement.MILLIGRAMS]: 'mg',
  [Measurement.POUNDS]: 'lb',
  [Measurement.OUNCES]: 'oz',
  [Measurement.TONS]: 't',
  [Measurement.LITERS]: 'L',
  [Measurement.MILLILITERS]: 'mL',
  [Measurement.CUBIC_METERS]: 'cu m',
  [Measurement.CUBIC_FEET]: 'cu ft',
  [Measurement.GALLONS]: 'gal',
  [Measurement.FLUID_OUNCES]: 'fl oz',
};

interface Subcategory {
  id: string;
  name: string;
}

interface VariationValue {
  id: string;
  label: string;
}

interface VariationAttribute {
  id: string;
  name: string;
  values: VariationValue[];
  newValue: string;
  isEditing?: boolean;
  measurement: Measurement;
}

@Component({
  selector: 'app-create-category',
  imports: [
    FormsModule,
    FloatLabelModule,
    InputTextModule,
    CardModule,
    ButtonModule,
    EditorModule,
    TreeSelectModule,
    DialogModule,
    ChipModule,
    CardModule,
    ReactiveFormsModule,
    InputNumberModule,
    SelectModule,
    ConfirmDialogModule,
    SkeletonModule,
    ToastModule,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './create-category.html',
  styleUrl: './create-category.scss',
})
export class CreateCategory implements OnInit {
  categoryForm: FormGroup;
  attributes: VariationAttribute[] = [];

  isEditMode = false;
  isLoading = false;
  categoryId: string | null = null;
  skeletonItems = Array(2);

  subcategories: Subcategory[] = [];
  newSubcategoryName = '';

  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private categoriesApi = inject(CategoriesApiService);

  private cdr = inject(ChangeDetectorRef);

  measurementOptions = Object.entries(Measurement).map(([key, value]) => {
    const abbr = measurementAbbreviations[value];
    const name = key.replace(/_/g, ' ').toLowerCase();
    return {
      label: abbr ? `${name} (${abbr})` : name,
      value: value,
    };
  });

  productUnitOptions = productUnitOptions.map(opt => ({
    ...opt,
    label: opt.label.toLowerCase()
  }));

  constructor() {
    this.categoryForm = this.fb.group({
      categoryName: [''],
      measurement: [ProductUnit.NONE],
    });
  }

  ngOnInit(): void {
    this.categoryId = this.route.snapshot.queryParamMap.get('id');
    this.isEditMode = this.route.snapshot.queryParamMap.get('mode') === 'edit';

    if (this.isEditMode && this.categoryId) {
      this.loadCategory();
    } else {
      this.loadInitialAttributes();
    }
  }

  loadCategory(): void {
    // TODO: implement actual loading
    this.isLoading = true;

    setTimeout(() => {
      this.isLoading = false;
      this.cdr.detectChanges();
    }, 500);
  }

  loadInitialAttributes(): void {
    this.attributes = [];
  }

  addAttributeInline(): void {
    const newAttr: VariationAttribute = {
      id: Date.now().toString(),
      name: 'New Attribute',
      values: [],
      newValue: '',
      isEditing: true,
      measurement: Measurement.NONE,
    };
    this.attributes.push(newAttr);
  }

  toggleEditName(attribute: VariationAttribute) {
    attribute.isEditing = !attribute.isEditing;
    if (attribute.isEditing) {
      setTimeout(() => {
        const input = document.querySelector(`#name-input-${attribute.id}`) as HTMLInputElement;
        input?.focus();
      }, 0);
    }
  }

  removeAttribute(attributeId: string): void {
    this.attributes = this.attributes.filter((attr) => attr.id !== attributeId);
  }

  addValue(attribute: VariationAttribute): void {
    const rawVal = attribute.newValue.trim();
    if (rawVal) {
      attribute.values.push({
        id: Date.now().toString(),
        label: rawVal,
      });
      attribute.newValue = '';
    }
  }

  getFormattedValue(attribute: VariationAttribute, rawValue: string): string {
    const abbr = measurementAbbreviations[attribute.measurement];
    return abbr ? `${rawValue}${abbr}` : rawValue;
  }

  removeValue(attribute: VariationAttribute, valueId: string): void {
    attribute.values = attribute.values.filter((val) => val.id !== valueId);
  }

  addSubcategory(): void {
    const name = this.newSubcategoryName.trim();
    if (name) {
      this.subcategories.push({ id: Date.now().toString(), name });
      this.newSubcategoryName = '';
    }
  }

  removeSubcategory(id: string): void {
    this.subcategories = this.subcategories.filter((s) => s.id !== id);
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
        this.categoryForm.reset();
        this.attributes = [];
        this.router.navigate(['/category']);
      },
    });
  }

  get hasCategoryName(): boolean {
    return !!this.categoryForm.get('categoryName')?.value?.trim();
  }

  onSubmit(): void {
    if (this.categoryForm.valid && this.hasCategoryName) {
      const formValue = this.categoryForm.value;
      const formData = {
        name: formValue.categoryName,
        measurement: formValue.measurement,
        subCategories: this.subcategories.length > 0 ? this.subcategories.map((s) => s.name) : undefined,
        attributes: this.attributes.length > 0 ? this.attributes.map((attr) => ({
          attributes: { [attr.name]: attr.values.map((v) => v.label) },
          measurement: attr.measurement,
        })) : undefined,
      };

      if (this.isEditMode) {
        console.log('Updating category:', this.categoryId);
        this.router.navigate(['/category'], { queryParams: { toast: 'updated' } });
      } else {
        this.isLoading = true;
        this.categoriesApi.create(formData as unknown as CategoryCreateRequest).subscribe({
          next: () => {
            this.isLoading = false;
            this.router.navigate(['/category'], { queryParams: { toast: 'created' } });
          },
          error: (err: unknown) => {
            this.isLoading = false;
            console.error('Failed to create category:', err);
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to create category. Please try again.',
            });
            this.cdr.detectChanges();
          },
        });
      }
    }
  }
}
