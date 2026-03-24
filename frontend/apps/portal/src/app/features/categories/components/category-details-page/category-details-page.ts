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
import {Menu, MenuModule} from 'primeng/menu';
import { ReturnPolicyListModal } from '../return-policy-list-modal/return-policy-list-modal';
import {
  Attribute,
  Category,
  ReturnPolicy,
  SubCategory,
  Measurement,
  MeasurementAbbreviations,
} from '@pentacore/models';
import { CategoriesApiService } from '../../services/categories-api';
import { ReturnPolicyApiService } from '../../services/return-policy-api';
import { AttributeApiService } from '../../services/attribute-api';
import {Card} from 'primeng/card';
import {AttributeCreateRequest} from '@pentacore/validators';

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
    ReturnPolicyListModal,
    ConfirmDialogModule,
    SelectModule,
    MenuModule,
    ChipModule,
    Card,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './category-details-page.html',
  styleUrl: './category-details-page.scss',
})
export class CategoryDetailsPage implements OnInit {
  private titleService = inject(Title);

  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private cdr = inject(ChangeDetectorRef);
  private categoriesApi = inject(CategoriesApiService);
  private returnPolicyApi = inject(ReturnPolicyApiService);
  private attributeApi = inject(AttributeApiService);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);

  isLoading = true;
  skeletonItems = Array(3);

  showReturnPolicyDialog = false;
  returnPolicies: ReturnPolicy[] = [];

  navigateToCategories() {
    this.router.navigate(['/category']);
  }

  categorySlug: string | null = null;
  category: Category | null = null;

  isEditingName = false;
  editCategoryName = '';
  editingSubcategoryId: number | null = null;
  editSubcategoryName = '';
  editingAttributeId: number | null = null;
  editAttributeName = '';

  // New Attribute Form state
  showAddAttributeForm = false;
  newAttributeName = '';
  newAttributeMeasurement: Measurement = Measurement.NONE;
  newAttributeValues: { id: string; rawValue: string }[] = [];
  newAttributeCurrentValue = '';

  measurementOptions = Object.entries(Measurement).map(([key, value]) => {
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

  ngOnInit(): void {
    this.titleService.setTitle('Category Details | Pentacore');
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

  onAddVariation(): void {
    if (!this.category) return;
    this.router.navigate(['/category/create'], {
      queryParams: { id: this.category.id, mode: 'edit' },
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

  onViewSubcategory(sub: SubCategory): void {
    this.router.navigate([`/category/${sub.slug}/details`]);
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
    } else {
      // Start edit — only the name is editable inline; measurement is set at creation
      this.editingAttributeId = attribute.id;
      this.editAttributeName = attribute.name;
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

  // ─── Return Policy State & Actions ────────────────────────────────────────

  returnPolicyMode: 'view' | 'edit' | 'create' = 'view';
  draftPolicyName = '';
  draftPolicyContent = '';

  loadReturnPolicies(): void {
    this.returnPolicyApi.getAll().subscribe({
      next: (policies: ReturnPolicy[]) => {
        this.returnPolicies = policies;
      },
      error: (err: unknown) => {
        console.error('Failed to load return policies', err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load return policies',
        });
      },
    });
  }

  openReturnPolicyDialog(): void {
    if (this.returnPolicies.length === 0) {
      this.loadReturnPolicies();
    }
    // Defer opening the dialog to avoid ExpressionChangedAfterItHasBeenCheckedError
    setTimeout(() => {
      this.showReturnPolicyDialog = true;
      this.cdr.detectChanges();
    });
  }

  onPolicySelected(policy: ReturnPolicy): void {
    if (!this.category) return;
    this.category.returnPolicyId = policy.id;
    this.category.returnPolicy = policy;
    this.saveReturnPolicy();
  }

  returnPolicyMenu: MenuItem[] = [
    {
      label: 'Edit',
      icon: 'pi pi-pencil',
      command: () => this.startEditPolicy(),
    },
    {
      label: 'Clear',
      icon: 'pi pi-times',
      styleClass: 'menu-danger',
      command: () => this.clearSelectedPolicy(),
    },
  ];

  clearSelectedPolicy(): void {
    if (!this.category) return;
    this.confirmationService.confirm({
      message: 'Are you sure you want to clear the return policy for this category?',
      header: 'Clear Policy',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.categoriesApi
          .updateReturnPolicy(this.category!.id, { returnPolicyId: null })
          .subscribe({
            next: () => {
              this.category!.returnPolicyId = null;
              this.category!.returnPolicy = null;
              this.returnPolicyMode = 'view';
              this.messageService.add({
                severity: 'success',
                summary: 'Success',
                detail: 'Return policy cleared',
              });
              this.cdr.detectChanges();
            },
            error: err => {
              console.error(err);
              this.messageService.add({
                severity: 'error',
                summary: 'Error',
                detail: 'Failed to clear return policy',
              });
              this.cdr.detectChanges();
            },
          });
      },
    });
  }

  startCreatePolicy(): void {
    this.returnPolicyMode = 'create';
    this.draftPolicyName = '';
    this.draftPolicyContent = '';
  }

  startEditPolicy(): void {
    if (!this.category?.returnPolicy) return;
    this.returnPolicyMode = 'edit';
    this.draftPolicyName = this.category.returnPolicy.name;
    this.draftPolicyContent = this.category.returnPolicy.content;
  }

  cancelPolicyEdit(): void {
    this.returnPolicyMode = 'view';
    this.draftPolicyName = '';
    this.draftPolicyContent = '';
  }

  savePolicy(): void {
    if (!this.category || !this.category.id) return;

    const name = this.draftPolicyName.trim();
    const content = this.draftPolicyContent.trim();

    if (!name || !content) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation',
        detail: 'Policy name and content are required.',
      });
      return;
    }

    if (this.returnPolicyMode === 'create') {
      // Create new policy and assign it to this category
      this.categoriesApi
        .updateReturnPolicy(this.category.id, {
          returnPolicy: { name, content },
        })
        .subscribe({
          next: updatedCategory => {
            this.category!.returnPolicyId = updatedCategory.returnPolicyId;
            this.category!.returnPolicy = updatedCategory.returnPolicy;
            this.returnPolicyMode = 'view';
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'New return policy created and assigned.',
            });

            // Refresh the policy list so the new policy is available next time
            this.loadReturnPolicies();
            this.cdr.detectChanges();
          },
          error: err => {
            console.error(err);
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to create return policy.',
            });
            this.cdr.detectChanges();
          },
        });
    } else if (this.returnPolicyMode === 'edit') {
      // Update existing policy via Return Policy API
      if (!this.category.returnPolicy) return;
      console.log('Updating policy:', { name, content });
      this.returnPolicyApi.update(this.category.returnPolicy.id, { name, content }).subscribe({
        next: updatedPolicy => {
          this.category!.returnPolicy!.name = updatedPolicy.name;
          this.category!.returnPolicy!.content = updatedPolicy.content;
          this.returnPolicyMode = 'view';
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Return policy updated.',
          });
          this.cdr.detectChanges();
        },
        error: err => {
          console.error(err);
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to update return policy.',
          });
          this.cdr.detectChanges();
        },
      });
    }
  }

  private saveReturnPolicy(): void {
    if (!this.category || !this.category.id) return;

    const payload = { returnPolicyId: this.category.returnPolicyId };

    this.categoriesApi.updateReturnPolicy(this.category.id, payload).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Return policy updated',
        });
      },
      error: err => {
        console.error(err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to update return policy',
        });
      },
    });
  }
}
