import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';
import { TooltipModule } from 'primeng/tooltip';
import { AutoCompleteModule, AutoCompleteCompleteEvent } from 'primeng/autocomplete';
import { SkeletonModule } from 'primeng/skeleton';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { MessageService, MenuItem } from 'primeng/api';
import { MenuModule, Menu } from 'primeng/menu';
import { ActivatedRoute } from '@angular/router';
import { CategoriesApiService } from '../../services/categories-api';
import { Category, SubCategory } from '@pentacore/models';

export type AppCategory = Category & {
  expanded?: boolean;
};

@Component({
  selector: 'app-categories-page',
  imports: [
    InputGroupModule,
    InputGroupAddonModule,
    InputTextModule,
    ButtonModule,
    FormsModule,
    TooltipModule,
    CommonModule,
    AutoCompleteModule,
    SkeletonModule,
    ConfirmDialogModule,
    ToastModule,
    MenuModule,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './categories-page.html',
  styleUrl: './categories-page.scss',
})
export class CategoriesPage implements OnInit {
  private confirmationService = inject(ConfirmationService);
  private router = inject(Router);
  private messageService = inject(MessageService);
  private route = inject(ActivatedRoute);
  private categoriesApi = inject(CategoriesApiService);

  isLoading = true;
  skeletonItems = Array(5); // renders 5 skeleton rows
  private cdr = inject(ChangeDetectorRef);

  navigateToCreateCategory() {
    this.router.navigate(['/category/create']);
  }

  searchSuggestions: string[] = [];
  searchQuery = '';

  onSearch(event: AutoCompleteCompleteEvent): void {
    const query = event.query.toLowerCase();

    const suggestions: string[] = [];
    this.categories.forEach((c) => {
      if (c.name.toLowerCase().includes(query)) suggestions.push(c.name);
      if (c.subCategories) {
        c.subCategories.forEach((s) => {
          if (s.name.toLowerCase().includes(query)) suggestions.push(s.name);
        });
      }
    });

    this.searchSuggestions = [...new Set(suggestions)];
    this.applyFilters();
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.applyFilters();
  }

  categories: AppCategory[] = [];
  filteredCategories: AppCategory[] = [];

  ngOnInit(): void {
    this.loadCategories();

    const toast = this.route.snapshot.queryParamMap.get('toast');
    if (toast === 'created') {
      setTimeout(() => {
        this.messageService.add({
          severity: 'success',
          summary: 'Category Created',
          detail: 'The category has been created successfully.',
          life: 4000,
        });
      }, 300); // slight delay so the page renders first
      this.router.navigate([], { replaceUrl: true }); // clean up the URL
    } else if (toast === 'updated') {
      setTimeout(() => {
        this.messageService.add({
          severity: 'success',
          summary: 'Category Updated',
          detail: 'The category has been updated successfully.',
          life: 4000,
        });
      }, 300);
      this.router.navigate([], { replaceUrl: true });
    }
  }

  private loadCategories(): void {
    this.isLoading = true;

    this.categoriesApi.getAll().subscribe({
      next: (data) => {
        this.categories = data;
        this.filteredCategories = [...data];
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to load categories', err);
        this.isLoading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load categories.',
        });
        this.cdr.detectChanges();
      },
    });
  }

  applyFilters(): void {
    if (!this.searchQuery.trim()) {
      this.filteredCategories = [...this.categories];
      return;
    }
    const q = this.searchQuery.toLowerCase();
    this.filteredCategories = this.categories.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.subCategories?.some((s) => s.name.toLowerCase().includes(q)),
    );
  }

  categoryMenuItems: MenuItem[] = [];
  subcategoryMenuItems: MenuItem[] = [];

  toggleCategoryMenu(event: Event, menu: Menu, category: AppCategory) {
    this.categoryMenuItems = [
      {
        label: 'Delete Category',
        icon: 'pi pi-trash',
        command: () => {
          this.onDeleteCategory(category);
        },
      },
    ];
    menu.toggle(event);
  }

  toggleSubcategoryMenu(event: Event, menu: Menu, sub: SubCategory, category: AppCategory) {
    this.subcategoryMenuItems = [
      {
        label: 'Delete Subcategory',
        icon: 'pi pi-trash',
        command: () => {
          this.onDeleteSubcategory(sub, category);
        },
      },
    ];
    menu.toggle(event);
  }

  toggleCategory(category: AppCategory): void {
    category.expanded = !category.expanded;
  }

  onViewCategory(category: AppCategory): void {
    this.router.navigate(['/category/details'], { queryParams: { id: category.id } });
  }

  onViewSubcategory(sub: SubCategory): void {
    this.router.navigate(['/category/details'], { queryParams: { id: sub.id, type: 'sub' } });
  }

  onDeleteCategory(category: AppCategory): void {
    this.confirmationService.confirm({
      message: `Are you sure you want to delete <strong>${category.name}</strong>? This category and its subcategories will be deleted permanently. This action cannot be undone.`,
      header: 'Delete Category',
      icon: 'pi pi-trash',
      acceptLabel: 'Yes, delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.categories = this.categories.filter((c) => c.id !== category.id);
        this.applyFilters();
      },
    });
  }

  onDeleteSubcategory(sub: SubCategory, category: AppCategory): void {
    this.confirmationService.confirm({
      message: `Are you sure you want to delete <strong>${sub.name}</strong>? This action cannot be undone.`,
      header: 'Delete Subcategory',
      icon: 'pi pi-trash',
      acceptLabel: 'Yes, delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        category.subCategories = category.subCategories?.filter((s) => s.id !== sub.id) || [];
        this.applyFilters();
      },
    });
  }
}
