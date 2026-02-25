import { Component, inject, OnInit } from '@angular/core';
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
import { CheckboxModule } from 'primeng/checkbox';
import { SelectModule } from 'primeng/select';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';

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
  unitOfMeasure: string;
  useDimensionalInput: boolean;
  dimensionWidth?: number | null;
  dimensionLength?: number | null;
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
    CheckboxModule,
    SelectModule,
    ConfirmDialogModule,
  ],
  providers: [ConfirmationService],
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
  categoryId: string | null = null;

  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private confirmationService = inject(ConfirmationService);

  constructor() {
    this.categoryForm = this.fb.group({
      parentCategories: [null],
      categoryName: [''],
      returnPolicyName: [''],
      returnPolicy: [''],
    });
  }

  ngOnInit(): void {
    this.loadCategories();
    this.loadInitialAttributes();
    this.loadReturnPolicies();

    this.categoryId = this.route.snapshot.queryParamMap.get('id');
    this.isEditMode = this.route.snapshot.queryParamMap.get('mode') === 'edit';

    if (this.isEditMode && this.categoryId) {
      this.loadCategory();
    }
  }

  loadCategories(): void {
    this.categories = [
      {
        key: '0',
        label: 'Category 1',
        children: [
          {
            key: '0-0',
            label: 'Subcategory 1-1',
          },
          {
            key: '0-1',
            label: 'Subcategory 1-2',
          },
        ],
      },
      {
        key: '1',
        label: 'Category 2',
        children: [
          {
            key: '1-0',
            label: 'Subcategory 2-1',
          },
          {
            key: '1-1',
            label: 'Subcategory 2-2',
          },
        ],
      },
    ];
  }

  loadCategory(): void {
    // Replace with your actual service call:
    // this.categoryService.getById(id).subscribe(category => {
    //   this.categoryForm.patchValue({
    //     categoryName: category.name,
    //     returnPolicyName: category.returnPolicyName,
    //     returnPolicy: category.returnPolicy,
    //   });
    //   this.attributes = category.attributes;
    // });

    // Mock example:
    this.categoryForm.patchValue({
      categoryName: 'Marine Plywood',
      returnPolicyName: '30-Day Return Policy',
      returnPolicy: '',
    });
  }

  unitOptions = [
    { label: 'None', value: 'none' },
    { label: 'Feet (ft)', value: 'ft' },
    { label: 'Meters (m)', value: 'm' },
    { label: 'Inches (in)', value: 'in' },
    { label: 'Centimeters (cm)', value: 'cm' },
    { label: 'Millimeters (mm)', value: 'mm' },
  ];

  loadInitialAttributes(): void {
    this.attributes = [
      {
        id: '1',
        name: 'Size',
        values: [{ id: '1', label: '4 × 8 ft' }],
        newValue: '',
        isEditing: true,
        unitOfMeasure: 'ft',
        useDimensionalInput: true,
        dimensionWidth: null,
        dimensionLength: null,
      },
      {
        id: '2',
        name: 'Faces',
        values: [{ id: '1', label: 'Single' }],
        newValue: '',
        isEditing: false,
        unitOfMeasure: 'none',
        useDimensionalInput: false,
        dimensionWidth: null,
        dimensionLength: null,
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
      unitOfMeasure: 'none',
      useDimensionalInput: false,
      dimensionWidth: null,
      dimensionLength: null,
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
    if (attribute.dimensionWidth && attribute.dimensionLength) {
      const unit = attribute.unitOfMeasure !== 'none' ? ` ${attribute.unitOfMeasure}` : '';
      const label = `${attribute.dimensionWidth} × ${attribute.dimensionLength}${unit}`;
      attribute.values.push({ id: Date.now().toString(), label });
      attribute.dimensionWidth = null;
      attribute.dimensionLength = null;
    }
  }

  removeValue(attribute: VariationAttribute, valueId: string): void {
    attribute.values = attribute.values.filter((val) => val.id !== valueId);
  }

  getUnitLabel(value: string): string {
    return this.unitOptions.find((u) => u.value === value)?.label ?? value;
  }

  loadReturnPolicies(): void {
    this.returnPolicies = [
      {
        id: '1',
        name: '30-Day Return Policy',
        content:
          'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco laboris nisi ut aliquip ex ea commodo consequat.',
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

  onSubmit(): void {
    if (this.categoryForm.valid) {
      const formData = {
        ...(this.categoryForm.value as {
          parentCategories: TreeNode[] | null;
          categoryName: string;
          returnPolicyName: string;
          returnPolicy: string;
        }),
        attributes: this.attributes.map((attr) => ({
          name: attr.name,
          unitOfMeasure: attr.unitOfMeasure,
          useDimensionalInput: attr.useDimensionalInput,
          values: attr.values.map((v) => v.label),
        })),
      };

      if (this.isEditMode) {
        console.log('Updating category:', this.categoryId);
      } else {
        console.log('Creating category:', this.categoryForm.value);
      }
      console.log('Form Data:', formData);
    }
  }
}
