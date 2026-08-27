import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { EditorModule } from 'primeng/editor';
import { ChipModule } from 'primeng/chip';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { FloatLabelModule } from 'primeng/floatlabel';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';
import { TooltipModule } from 'primeng/tooltip';
import { ConfirmationService, MessageService, MenuItem } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { SelectModule } from 'primeng/select';
import { ToastModule } from 'primeng/toast';
import { Menu, MenuModule } from 'primeng/menu';
import { CardModule } from 'primeng/card';
import {
  Attribute,
  AttributeValue,
  Category,
  ItemClass,
  SubCategory,
  Measurement,
  MeasurementAbbreviations,
  PermissionAction,
} from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { CategoriesApiService } from '../../services/categories-api';
import { AttributeApiService } from '../../services/attribute-api';
import { AttributeValueApiService } from '../../services/attribute-value-api';
import { AttributeCreateRequest } from '@pentacore/validators';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-category-details-page',
  imports: [
    ButtonModule,
    CommonModule,
    TagModule,
    TooltipModule,
    SkeletonModule,
    EditorModule,
    FormsModule,
    InputTextModule,
    FloatLabelModule,
    ConfirmDialogModule,
    SelectModule,
    MenuModule,
    ChipModule,
    ToastModule,
    CardModule,
  ],
  providers: [MessageService],
  templateUrl: './category-details-page.html',
  styleUrl: './category-details-page.scss',
})
export class CategoryDetailsPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private cdr = inject(ChangeDetectorRef);
  private categoriesApi = inject(CategoriesApiService);
  private attributeApi = inject(AttributeApiService);
  private attributeValueApi = inject(AttributeValueApiService);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  // Add a helper method to safely evaluate NONE instead of exporting the enum directly
  isMeasurementNone(measurement?: string | Measurement | null): boolean {
    return !measurement || measurement === Measurement.NONE || measurement === 'none';
  }

  isLoading = true;
  skeletonItems = Array(3);

  navigateToCategories() {
    this.router.navigate(['/category']);
  }

  categorySlug: string | null = null;
  category: Category | null = null;

  isEditingName = false;
  editCategoryName = '';
  isEditingItemClass = false;
  editItemClass: ItemClass = ItemClass.LIGHT;
  editingSubcategoryId: number | null = null;
  editSubcategoryName = '';
  editingAttributeId: number | null = null;
  editAttributeName = '';

  // Attribute value editing state
  editingValueId: number | null = null;
  editValueString = '';
  newValueString = '';

  // New Attribute Form state
  showAddAttributeForm = false;
  newAttributeName = '';
  newAttributeMeasurement: Measurement = Measurement.NONE;
  newAttributeValues: { id: string; rawValue: string }[] = [];
  newAttributeCurrentValue = '';

  readonly ItemClass = ItemClass;

  itemClassOptions = [
    { label: 'Light', value: ItemClass.LIGHT },
    { label: 'Heavy', value: ItemClass.HEAVY },
  ];

  measurementOptions = (Object.values(Measurement) as Measurement[]).map(value => {
    const key = value === Measurement.NONE ? 'none' : value;
    const abbr = MeasurementAbbreviations[value];
    const name = key.replace(/_/g, ' ').toLowerCase();
    return {
      label: abbr ? `${name} (${abbr})` : name,
      value: value,
    };
  });

  getFormattedValue(rawValue: string, measurement: Measurement | string): string {
    const abbr = MeasurementAbbreviations[measurement as string];
    return abbr ? `${rawValue} ${abbr}` : rawValue;
  }

  getMeasurementLabel(measurement: string): string {
    if (!measurement || measurement === Measurement.NONE) return 'None';
    const option = this.measurementOptions.find(o => o.value === measurement);
    return option ? option.label : measurement;
  }

  ngOnInit(): void {
    this.titleService.setTitle(`Category Details | ${this.brandThemeService.companyName()}`);
    this.categorySlug = this.route.snapshot.paramMap.get('category-id');

    if (this.categorySlug) {
      this.loadCategory(this.categorySlug);
    }
  }

  private loadCategory(slug: string): void {
    this.isLoading = true;
    this.categoriesApi.get(slug).subscribe({
      next: data => {
        this.category = data;
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: err => {
        console.error('Failed to load category', err);
        this.isLoading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load category details',
        });
        this.cdr.detectChanges();
      },
    });
  }

  toggleEditName(): void {
    if (!this.category) return;
    this.isEditingName = !this.isEditingName;
    if (this.isEditingName) {
      this.editCategoryName = this.category.name;
    }
  }

  onSaveCategoryName(): void {
    if (!this.category || !this.category.id) return;

    const newName = this.editCategoryName.trim();
    if (!newName || newName === this.category.name) {
      this.toggleEditName();
      return;
    }

    // Do not set isLoading here to avoid resetting UI state during save
    this.categoriesApi.updateName(this.category.id, newName).subscribe({
      next: updatedCategory => {
        this.category!.name = updatedCategory.name;
        this.category!.updatedAt = updatedCategory.updatedAt;
        if (updatedCategory.slug !== this.categorySlug) {
          // update URL to reflect new slug, without reloading the page data
          this.categorySlug = updatedCategory.slug;
          this.router.navigate(['/category', this.categorySlug, 'details'], { replaceUrl: true });
        }
        this.isEditingName = false;
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Category name updated',
        });
        this.cdr.detectChanges();
      },
      error: err => {
        console.error(err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to update category name',
        });
        this.cdr.detectChanges();
      },
    });
  }

  toggleEditItemClass(): void {
    if (!this.category) return;
    this.isEditingItemClass = !this.isEditingItemClass;
    if (this.isEditingItemClass) {
      this.editItemClass = this.category.itemClass || ItemClass.LIGHT;
    }
  }

  onSaveCategoryItemClass(): void {
    if (!this.category || !this.category.id) return;

    if (this.editItemClass === this.category.itemClass) {
      this.toggleEditItemClass();
      return;
    }

    this.categoriesApi.updateItemClass(this.category.id, this.editItemClass).subscribe({
      next: res => {
        this.category!.itemClass = res.itemClass;
        this.isEditingItemClass = false;
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Item class updated successfully',
        });
        this.cdr.detectChanges();
      },
      error: err => {
        console.error(err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to update item class',
        });
        this.cdr.detectChanges();
      },
    });
  }

  showAddSubcategoryForm = false;
  newSubcategoryName = '';

  toggleAddSubcategoryForm(): void {
    this.showAddSubcategoryForm = !this.showAddSubcategoryForm;
    if (!this.showAddSubcategoryForm) {
      this.newSubcategoryName = '';
    }
  }

  get isNewSubcategoryNameValid(): boolean {
    const name = this.newSubcategoryName.trim().toLowerCase();
    if (!name) return false;
    if (!this.category?.subCategories) return true;
    return !this.category.subCategories.some(sub => sub.name.toLowerCase() === name);
  }

  submitNewSubcategory(): void {
    if (!this.category || !this.category.id) return;
    const name = this.newSubcategoryName.trim();
    if (!this.isNewSubcategoryNameValid) return;

    this.categoriesApi.createSubCategory(this.category.id, name).subscribe({
      next: createdSub => {
        if (!this.category!.subCategories) {
          this.category!.subCategories = [];
        }
        this.category!.subCategories.push(createdSub);
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Subcategory created successfully',
        });
        this.toggleAddSubcategoryForm();
        this.cdr.detectChanges();
      },
      error: err => {
        console.error(err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to create subcategory',
        });
        this.cdr.detectChanges();
      },
    });
  }

  toggleEditSubcategory(sub: SubCategory): void {
    if (this.editingSubcategoryId === sub.id) {
      // Cancel edit
      this.editingSubcategoryId = null;
      this.editSubcategoryName = '';
    } else {
      // Start edit
      this.editingSubcategoryId = sub.id;
      this.editSubcategoryName = sub.name;
    }
  }

  onSaveSubcategoryName(sub: SubCategory): void {
    if (!this.category || !this.category.id) return;

    const newName = this.editSubcategoryName.trim();
    if (!newName || newName === sub.name) {
      this.toggleEditSubcategory(sub);
      return;
    }

    // We do not set isLoading here to avoid reloading the whole page state and making the UI jump
    this.categoriesApi.updateSubCategory(this.category.id, sub.id, newName).subscribe({
      next: updatedSub => {
        sub.name = updatedSub.name;
        sub.updatedAt = updatedSub.updatedAt;
        sub.slug = updatedSub.slug;
        this.editingSubcategoryId = null;
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Subcategory name updated',
        });
        this.cdr.detectChanges();
      },
      error: err => {
        console.error(err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to update subcategory name',
        });
        this.cdr.detectChanges();
      },
    });
  }

  onDeleteSubcategory(sub: SubCategory): void {
    if (!this.category || !this.category.id) return;
    this.confirmationService.confirm({
      message: `Are you sure you want to delete the subcategory <strong>${sub.name}</strong>?`,
      header: 'Delete Subcategory',
      icon: 'pi pi-exclamation-triangle',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.categoriesApi.deleteSubCategory(this.category!.id, sub.id).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Subcategory deleted successfully',
            });
            if (this.category && this.category.subCategories) {
              this.category.subCategories = this.category.subCategories.filter(
                s => s.id !== sub.id
              );
              this.cdr.detectChanges();
            }
          },
          error: err => {
            console.error(err);
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to delete subcategory',
            });
            this.cdr.detectChanges();
          },
        });
      },
    });
  }

  selectedSubcategory: SubCategory | null = null;
  subcategoryMenu: MenuItem[] = [
    {
      label: 'Edit Name',
      icon: 'pi pi-pencil',
      command: () => {
        if (this.selectedSubcategory) this.toggleEditSubcategory(this.selectedSubcategory);
      },
    },
    {
      label: 'Delete',
      icon: 'pi pi-trash',
      styleClass: 'menu-danger',
      command: () => {
        if (this.selectedSubcategory) this.onDeleteSubcategory(this.selectedSubcategory);
      },
    },
  ];

  openSubcategoryMenu(event: Event, sub: SubCategory, menu: Menu): void {
    this.selectedSubcategory = sub;
    menu.toggle(event);
  }

  toggleEditAttribute(attribute: Attribute): void {
    if (this.editingAttributeId === attribute.id) {
      // Cancel edit
      this.editingAttributeId = null;
      this.editAttributeName = '';
      this.cancelEditValue();
      this.newValueString = '';
    } else {
      // Start edit — only the name is editable inline; measurement is set at creation
      this.editingAttributeId = attribute.id;
      this.editAttributeName = attribute.name;
      this.cancelEditValue();
      this.newValueString = '';
    }
  }

  onSaveAttributeName(attribute: Attribute): void {
    if (!this.category || !this.category.id) return;

    const newName = this.editAttributeName.trim();
    if (!newName || newName === attribute.name) {
      this.toggleEditAttribute(attribute);
      return;
    }

    // Do not set isLoading here to avoid reloading the whole page state and making the UI jump
    this.attributeApi
      .update(this.category.id, attribute.id, {
        name: newName,
        // Keep the existing measurement — measurement is not editable inline
        measurement: attribute.measurement,
        attributeValues:
          attribute.values?.map(v => ({ id: v.id, action: 'update' as const, value: v.value })) ||
          [],
      })
      .subscribe({
        next: updatedAttribute => {
          if (this.category?.attributes) {
            const idx = this.category.attributes.findIndex(a => a.id === attribute.id);
            if (idx !== -1) {
              this.category.attributes[idx] = {
                ...this.category.attributes[idx],
                ...updatedAttribute,
              };
            }
          }
          this.editingAttributeId = null;
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Attribute updated',
          });
          this.cdr.detectChanges();
        },
        error: err => {
          console.error(err);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to update attribute',
          });
          this.cdr.detectChanges();
        },
      });
  }

  onDeleteAttribute(attribute: Attribute): void {
    if (!this.category || !this.category.id) return;
    this.confirmationService.confirm({
      message: `Are you sure you want to delete the attribute <strong>${attribute.name}</strong>?`,
      header: 'Delete Attribute',
      icon: 'pi pi-exclamation-triangle',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.attributeApi.delete(this.category!.id, attribute.id).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Attribute deleted successfully',
            });
            if (this.category && this.category.attributes) {
              this.category.attributes = this.category.attributes.filter(
                a => a.id !== attribute.id
              );
              this.cdr.detectChanges();
            }
          },
          error: err => {
            console.error(err);
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to delete attribute',
            });
            this.cdr.detectChanges();
          },
        });
      },
    });
  }

  selectedAttribute: Attribute | null = null;
  attributeMenu: MenuItem[] = [
    {
      label: 'Edit',
      icon: 'pi pi-pencil',
      command: () => {
        if (this.selectedAttribute) this.toggleEditAttribute(this.selectedAttribute);
      },
    },
    {
      label: 'Delete',
      icon: 'pi pi-trash',
      styleClass: 'menu-danger',
      command: () => {
        if (this.selectedAttribute) this.onDeleteAttribute(this.selectedAttribute);
      },
    },
  ];

  openAttributeMenu(event: Event, attribute: Attribute, menu: Menu): void {
    this.selectedAttribute = attribute;
    menu.toggle(event);
  }

  addNewAttributeValue(): void {
    const rawVal = this.newAttributeCurrentValue.trim();
    if (!rawVal) return;

    const isDuplicate = this.newAttributeValues.some(
      v => v.rawValue.toLowerCase() === rawVal.toLowerCase()
    );

    if (isDuplicate) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Duplicate Value',
        detail: `The value "${rawVal}" is already added.`,
      });
      return;
    }

    this.newAttributeValues.push({ id: Date.now().toString(), rawValue: rawVal });
    this.newAttributeCurrentValue = '';
  }

  removeNewAttributeValue(id: string): void {
    this.newAttributeValues = this.newAttributeValues.filter(v => v.id !== id);
  }

  cancelAddAttribute(): void {
    this.showAddAttributeForm = false;
    this.newAttributeName = '';
    this.newAttributeMeasurement = Measurement.NONE;
    this.newAttributeValues = [];
    this.newAttributeCurrentValue = '';
  }

  submitNewAttribute(): void {
    if (!this.category || !this.category.id) return;
    const name = this.newAttributeName.trim();
    if (!name || this.newAttributeValues.length === 0) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation',
        detail: 'Attribute must have a name and at least one value.',
      });
      return;
    }
    const dto: AttributeCreateRequest = {
      attributes: { [name]: this.newAttributeValues.map(v => v.rawValue) },
      measurement: this.newAttributeMeasurement,
    };
    this.attributeApi.create(this.category.id, dto).subscribe({
      next: createdAttributes => {
        this.category!.attributes = [...(this.category!.attributes || []), ...createdAttributes];
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: `Attribute "${name}" created.`,
        });
        this.cancelAddAttribute();
        this.cdr.detectChanges();
      },
      error: err => {
        console.error(err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to create attribute.',
        });
        this.cdr.detectChanges();
      },
    });
  }

  // ── Attribute Value CRUD ────────────────────────────────────

  private isValueDuplicate(attribute: Attribute, value: string, excludeId?: number): boolean {
    if (!attribute.values) return false;
    return attribute.values.some(
      v => v.value.toLowerCase() === value.toLowerCase() && v.id !== excludeId
    );
  }

  startEditValue(val: AttributeValue): void {
    this.editingValueId = val.id;
    this.editValueString = val.value;
  }

  cancelEditValue(): void {
    this.editingValueId = null;
    this.editValueString = '';
  }

  onSaveValueEdit(attribute: Attribute, val: AttributeValue): void {
    if (!this.category) return;
    const newVal = this.editValueString.trim();
    if (!newVal || newVal === val.value) {
      this.cancelEditValue();
      return;
    }

    if (this.isValueDuplicate(attribute, newVal, val.id)) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Duplicate Value',
        detail: `The value "${newVal}" already exists in this attribute.`,
      });
      return;
    }

    this.attributeValueApi.update(this.category.id, attribute.id, val.id, newVal).subscribe({
      next: updated => {
        val.value = updated.value;
        this.cancelEditValue();
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Value updated',
        });
        this.cdr.detectChanges();
      },
      error: err => {
        console.error(err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to update value',
        });
        this.cdr.detectChanges();
      },
    });
  }

  onCreateValue(attribute: Attribute): void {
    if (!this.category) return;
    const newVal = this.newValueString.trim();
    if (!newVal) return;

    if (this.isValueDuplicate(attribute, newVal)) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Duplicate Value',
        detail: `The value "${newVal}" already exists in this attribute.`,
      });
      return;
    }

    this.attributeValueApi.create(this.category.id, attribute.id, [newVal]).subscribe({
      next: createdValues => {
        if (!attribute.values) attribute.values = [];
        attribute.values.push(...createdValues);
        this.newValueString = '';
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: `Value "${newVal}" added`,
        });
        this.cdr.detectChanges();
      },
      error: err => {
        console.error(err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to create value',
        });
        this.cdr.detectChanges();
      },
    });
  }

  onDeleteValue(attribute: Attribute, val: AttributeValue): void {
    if (!this.category) return;
    this.confirmationService.confirm({
      message: `Are you sure you want to delete the value <strong>${val.value}</strong>?`,
      header: 'Delete Value',
      icon: 'pi pi-exclamation-triangle',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.attributeValueApi.delete(this.category!.id, attribute.id, val.id).subscribe({
          next: () => {
            if (attribute.values) {
              attribute.values = attribute.values.filter(v => v.id !== val.id);
            }
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Value deleted',
            });
            this.cdr.detectChanges();
          },
          error: err => {
            console.error(err);
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to delete value',
            });
            this.cdr.detectChanges();
          },
        });
      },
    });
  }
}
