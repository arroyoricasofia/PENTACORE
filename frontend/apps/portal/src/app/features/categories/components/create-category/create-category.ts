import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { FloatLabelModule } from 'primeng/floatlabel';
import { InputTextModule } from 'primeng/inputtext';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { EditorModule } from 'primeng/editor';
import { TreeSelectModule } from 'primeng/treeselect';
import { TreeNode } from 'primeng/api';
import { DialogModule } from 'primeng/dialog';
import { ChipModule } from 'primeng/chip';
import { ActivatedRoute, Router } from '@angular/router';
import {
  ReturnPolicy,
  ReturnPolicyListModal,
} from '../return-policy-list-modal/return-policy-list-modal';
import { InputNumberModule } from 'primeng/inputnumber';
import { RadioButtonModule } from 'primeng/radiobutton';
import { SelectModule } from 'primeng/select';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { SkeletonModule } from 'primeng/skeleton';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';

interface Subcategory {
  id: string;
  name: string;
}

// Dimension type options
export type DimensionType =
  | 'none'
  | 'width_height'
  | 'length_height'
  | 'width_length'
  | 'width_length_height';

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
  dimensionType: DimensionType;
  // Dimension input fields
  dimensionWidth?: number | null;
  dimensionLength?: number | null;
  dimensionHeight?: number | null;
  unitOfMeasure: string;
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
    ReturnPolicyListModal,
    InputNumberModule,
    RadioButtonModule,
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
  categories: TreeNode[] = [];
  attributes: VariationAttribute[] = [];
  showAddAttributeDialog = false;
  showReturnPolicyDialog = false;
  returnPolicies: ReturnPolicy[] = [];

  isEditMode = false;
  isLoading = false;
  categoryId: string | null = null;
  skeletonItems = Array(2);

  subcategories: Subcategory[] = [];
  newSubcategoryName = '';

  categoryNames: { id: string; name: string }[] = [];
  newCategoryName = '';

  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  private cdr = inject(ChangeDetectorRef);

  dimensionTypeOptions: { label: string; value: DimensionType }[] = [
    { label: 'No dimensional input', value: 'none' },
    { label: 'Use dimensional input (Width × Height)', value: 'width_height' },
    { label: 'Use dimensional input (Length × Height)', value: 'length_height' },
    { label: 'Use dimensional input (Width × Length)', value: 'width_length' },
    { label: 'Use dimensional input (Width × Length × Height)', value: 'width_length_height' },
  ];

  unitOptions = [
    { label: 'None', value: 'none' },
    { label: 'Feet (ft)', value: 'ft' },
    { label: 'Meters (m)', value: 'm' },
    { label: 'Inches (in)', value: 'in' },
    { label: 'Centimeters (cm)', value: 'cm' },
    { label: 'Millimeters (mm)', value: 'mm' },
  ];

  constructor() {
    this.categoryForm = this.fb.group({
      parentCategories: [null],
      returnPolicyName: [''],
      returnPolicy: [''],
    });
  }

  ngOnInit(): void {
    this.loadCategories();
    this.loadReturnPolicies();

    this.categoryId = this.route.snapshot.queryParamMap.get('id');
    this.isEditMode = this.route.snapshot.queryParamMap.get('mode') === 'edit';

    if (this.isEditMode && this.categoryId) {
      this.loadCategory();
    } else {
      this.loadInitialAttributes();
    }

    // When a parent category is selected, clear variations and policy data
    this.categoryForm.get('parentCategories')?.valueChanges.subscribe((value) => {
      if (value) {
        this.attributes = [];
        this.categoryForm.patchValue({ returnPolicyName: '', returnPolicy: '' });
      }
    });
  }

  loadCategories(): void {
    this.categories = [
      {
        key: '0',
        label: 'Category 1',
        children: [
          { key: '0-0', label: 'Subcategory 1-1' },
          { key: '0-1', label: 'Subcategory 1-2' },
        ],
      },
      {
        key: '1',
        label: 'Category 2',
        children: [
          { key: '1-0', label: 'Subcategory 2-1' },
          { key: '1-1', label: 'Subcategory 2-2' },
        ],
      },
    ];
  }

  loadCategory(): void {
    this.isLoading = true;

    setTimeout(() => {
      this.categoryForm.patchValue({
        returnPolicyName: '30-Day Return Policy',
        returnPolicy: '',
      });
      this.categoryNames = [{ id: '1', name: 'Marine Plywood' }];
      this.subcategories = [{ id: '1', name: 'Woodgrains' }];
      this.loadInitialAttributes();
      this.isLoading = false;
      this.cdr.detectChanges();
    }, 1500);
  }

  loadInitialAttributes(): void {
    this.attributes = [
      {
        id: '1',
        name: 'Size',
        values: [{ id: '1', label: '4 × 8 ft' }],
        newValue: '',
        isEditing: true,
        dimensionType: 'length_height',
        unitOfMeasure: 'ft',
        dimensionWidth: null,
        dimensionLength: null,
        dimensionHeight: null,
      },
      {
        id: '2',
        name: 'Faces',
        values: [{ id: '1', label: 'Single' }],
        newValue: '',
        isEditing: false,
        dimensionType: 'none',
        unitOfMeasure: 'none',
        dimensionWidth: null,
        dimensionLength: null,
        dimensionHeight: null,
      },
    ];
  }

  addAttributeInline(): void {
    const newAttr: VariationAttribute = {
      id: Date.now().toString(),
      name: 'New Attribute',
      values: [],
      newValue: '',
      isEditing: true,
      dimensionType: 'none',
      unitOfMeasure: 'none',
      dimensionWidth: null,
      dimensionLength: null,
      dimensionHeight: null,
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

  /** Returns true if the selected dimensionType uses dimensional inputs */
  isDimensional(attribute: VariationAttribute): boolean {
    return attribute.dimensionType !== 'none';
  }

  /** Returns whether a given dimension axis is active for the attribute */
  hasWidth(attr: VariationAttribute): boolean {
    return ['width_height', 'width_length', 'width_length_height'].includes(attr.dimensionType);
  }

  hasLength(attr: VariationAttribute): boolean {
    return ['length_height', 'width_length', 'width_length_height'].includes(attr.dimensionType);
  }

  hasHeight(attr: VariationAttribute): boolean {
    return ['width_height', 'length_height', 'width_length_height'].includes(attr.dimensionType);
  }

  addValue(attribute: VariationAttribute): void {
    if (attribute.newValue.trim()) {
      const unit = attribute.unitOfMeasure !== 'none' ? ` ${attribute.unitOfMeasure}` : '';
      attribute.values.push({
        id: Date.now().toString(),
        label: `${attribute.newValue.trim()}${unit}`,
      });
      attribute.newValue = '';
    }
  }

  addDimensionalValue(attribute: VariationAttribute): void {
    const parts: string[] = [];
    if (this.hasWidth(attribute) && attribute.dimensionWidth)
      parts.push(`${attribute.dimensionWidth}`);
    if (this.hasLength(attribute) && attribute.dimensionLength)
      parts.push(`${attribute.dimensionLength}`);
    if (this.hasHeight(attribute) && attribute.dimensionHeight)
      parts.push(`${attribute.dimensionHeight}`);

    if (parts.length > 0) {
      const unit = attribute.unitOfMeasure !== 'none' ? ` ${attribute.unitOfMeasure}` : '';
      const label = parts.join(' × ') + unit;
      attribute.values.push({ id: Date.now().toString(), label });
      attribute.dimensionWidth = null;
      attribute.dimensionLength = null;
      attribute.dimensionHeight = null;
    }
  }

  isDimensionalAddDisabled(attribute: VariationAttribute): boolean {
    if (this.hasWidth(attribute) && !attribute.dimensionWidth) return true;
    if (this.hasLength(attribute) && !attribute.dimensionLength) return true;
    if (this.hasHeight(attribute) && !attribute.dimensionHeight) return true;
    return false;
  }

  removeValue(attribute: VariationAttribute, valueId: string): void {
    attribute.values = attribute.values.filter((val) => val.id !== valueId);
  }

  get isSubcategory(): boolean {
    return !!this.categoryForm.get('parentCategories')?.value;
  }

  addCategoryName(): void {
    const name = this.newCategoryName.trim();
    if (name && !this.categoryNames.find((c) => c.name.toLowerCase() === name.toLowerCase())) {
      this.categoryNames.push({ id: Date.now().toString(), name });
      this.newCategoryName = '';
    }
  }

  removeCategoryName(id: string): void {
    this.categoryNames = this.categoryNames.filter((c) => c.id !== id);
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

  loadReturnPolicies(): void {
    this.returnPolicies = [
      {
        id: '1',
        name: '30-Day Return Policy',
        content:
          'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.',
      },
      {
        id: '2',
        name: '60-Day Return Policy',
        content:
          'Items can be returned within 60 days of purchase for a full refund. Products must be in original condition with tags attached.',
      },
      {
        id: '3',
        name: '90-Day Return Policy',
        content:
          'Items can be returned within 90 days of purchase for a full refund. Products must be in original condition with all original packaging.',
      },
      {
        id: '4',
        name: 'No Returns',
        content:
          'All sales are final. No returns, refunds, or exchanges will be accepted for products in this category.',
      },
    ];
  }

  openReturnPolicyDialog(): void {
    this.showReturnPolicyDialog = true;
  }

  onPolicySelected(policy: ReturnPolicy): void {
    this.categoryForm.patchValue({
      returnPolicyName: policy.name,
      returnPolicy: policy.content,
    });
  }

  clearSelectedPolicy(): void {
    this.categoryForm.patchValue({
      returnPolicyName: '',
      returnPolicy: '',
    });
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

  get hasCategories(): boolean {
    return this.categoryNames.length > 0;
  }

  onSubmit(): void {
    if (this.categoryForm.valid && this.hasCategories) {
      const formData = {
        parentCategories: this.categoryForm.value.parentCategories,
        categoryNames: this.categoryNames.map((c) => c.name),
        ...(!this.isSubcategory && {
          attributes: this.attributes.map((attr) => ({
            name: attr.name,
            dimensionType: attr.dimensionType,
            unitOfMeasure: attr.unitOfMeasure,
            values: attr.values.map((v) => v.label),
          })),
          returnPolicyName: this.categoryForm.value.returnPolicyName,
          returnPolicy: this.categoryForm.value.returnPolicy,
        }),
      };

      if (this.isEditMode) {
        console.log('Updating category:', this.categoryId);
        this.router.navigate(['/category'], { queryParams: { toast: 'updated' } });
      } else {
        console.log('Creating categories:', formData);
        this.router.navigate(['/category'], { queryParams: { toast: 'created' } });
      }
      console.log('Form Data:', formData);
    }
  }
}
