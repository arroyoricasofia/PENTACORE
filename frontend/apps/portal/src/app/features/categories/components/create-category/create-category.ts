import { Title } from '@angular/platform-browser';
import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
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
import { ItemClass, Measurement, MeasurementAbbreviations, ProductUnit } from '@pentacore/models';
import { CategoryCreateRequest } from '@pentacore/validators';
import { CategoriesApiService } from '../../services/categories-api';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

const productUnitOptions = Object.entries(ProductUnit).map(([key, value]) => ({
  label: key.replace(/_/g, ' '),
  value: value,
}));

const itemClassOptions = [
  { label: 'Light', value: ItemClass.LIGHT },
  { label: 'Heavy', value: ItemClass.HEAVY },
];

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
  providers: [MessageService],
  templateUrl: './create-category.html',
  styleUrl: './create-category.scss',
})
export class CreateCategory implements OnInit {
  private titleService = inject(Title);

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
  protected readonly brandThemeService = inject(BrandThemeService);

  private cdr = inject(ChangeDetectorRef);

  measurementOptions = (Object.values(Measurement) as Measurement[]).map(value => {
    const key = value === Measurement.NONE ? 'none' : value;
    const abbr = MeasurementAbbreviations[value];
    const name = key.replace(/_/g, ' ').toLowerCase();
    return {
      label: abbr ? `${name} (${abbr})` : name,
      value: value,
    };
  });

  productUnitOptions = productUnitOptions.map(opt => ({
    ...opt,
    label: opt.label.toLowerCase(),
  }));

  itemClassOptions = itemClassOptions;

  constructor() {
    this.categoryForm = this.fb.group({
      categoryName: ['', Validators.required],
      measurement: [ProductUnit.PIECES, Validators.required],
      itemClass: [ItemClass.LIGHT, Validators.required],
    });
  }

  ngOnInit(): void {
    this.titleService.setTitle(`Create Category | ${this.brandThemeService.companyName()}`);
    this.categoryId = this.route.snapshot.queryParamMap.get('id');
    this.isEditMode = this.route.snapshot.queryParamMap.get('mode') === 'edit';
  }

  addAttributeInline(): void {
    const newAttr: VariationAttribute = {
      id: Date.now().toString(),
      name: '',
      values: [],
      newValue: '',
      measurement: Measurement.NONE,
    };
    this.attributes.push(newAttr);
  }

  removeAttribute(attributeId: string): void {
    this.attributes = this.attributes.filter(attr => attr.id !== attributeId);
  }

  addValue(attribute: VariationAttribute): void {
    const rawVal = attribute.newValue.trim();
    if (rawVal) {
      const isDuplicate = attribute.values.some(
        v => v.label.toLowerCase() === rawVal.toLowerCase()
      );

      if (isDuplicate) {
        this.messageService.add({
          severity: 'warn',
          summary: 'Duplicate Value',
          detail: `The value "${rawVal}" is already added.`,
        });
        return;
      }

      attribute.values.push({
        id: Date.now().toString(),
        label: rawVal,
      });
      attribute.newValue = '';
    }
  }

  getFormattedValue(attribute: VariationAttribute, rawValue: string): string {
    const abbr = MeasurementAbbreviations[attribute.measurement];
    return abbr ? `${rawValue}${abbr}` : rawValue;
  }

  removeValue(attribute: VariationAttribute, valueId: string): void {
    attribute.values = attribute.values.filter(val => val.id !== valueId);
  }

  addSubcategory(): void {
    const name = this.newSubcategoryName.trim();
    if (name) {
      this.subcategories.push({ id: Date.now().toString(), name });
      this.newSubcategoryName = '';
    }
  }

  removeSubcategory(id: string): void {
    this.subcategories = this.subcategories.filter(s => s.id !== id);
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

  get hasValidAttributes(): boolean {
    return this.attributes.every(attr => attr.values.length > 0);
  }

  onSubmit(): void {
    if (!this.hasValidAttributes) {
      this.messageService.add({
        severity: 'error',
        summary: 'Validation Error',
        detail: 'Every attribute must have at least one value.',
      });
      return;
    }

    if (this.categoryForm.valid && this.hasCategoryName && this.hasValidAttributes) {
      const formValue = this.categoryForm.value;
      const formData = {
        name: formValue.categoryName,
        measurement: formValue.measurement,
        itemClass: formValue.itemClass,
        subCategories:
          this.subcategories.length > 0 ? this.subcategories.map(s => s.name) : undefined,
        attributes:
          this.attributes.length > 0
            ? this.attributes.map(attr => ({
                attributes: { [attr.name]: attr.values.map(v => v.label) },
                measurement: attr.measurement,
              }))
            : undefined,
      };

      if (this.isEditMode) {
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
