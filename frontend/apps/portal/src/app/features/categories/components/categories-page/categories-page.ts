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
import { MessageService } from 'primeng/api';
import { ActivatedRoute } from '@angular/router';

interface Subcategory {
  id: string;
  name: string;
  productCount: number;
}

interface Category {
  id: string;
  name: string;
  productCount: number;
  subcategories: Subcategory[];
  expanded?: boolean;
}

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
      c.subcategories.forEach((s) => {
        if (s.name.toLowerCase().includes(query)) suggestions.push(s.name);
      });
    });

    this.searchSuggestions = [...new Set(suggestions)];
    this.applyFilters();
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.applyFilters();
  }

  categories: Category[] = [
    {
      id: '1',
      name: 'Marine Plywood',
      productCount: 20,
      expanded: true,
      subcategories: [
        { id: 's1', name: 'Plain Colors', productCount: 10 },
        { id: 's2', name: 'Woodgrains', productCount: 10 },
      ],
    },
    {
      id: '2',
      name: 'Melamine Laminated Marine Plywood',
      productCount: 20,
      expanded: false,
      subcategories: [
        { id: 's3', name: 'Matte Finish', productCount: 12 },
        { id: 's4', name: 'Glossy Finish', productCount: 8 },
      ],
    },
  ];

  filteredCategories: Category[] = [];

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

    // Replace this timeout with your actual data-fetching call.
    //this.categoryService.getCategories().subscribe((data) => {
    //this.categories = data;
    //this.filteredCategories = [...data];
    //this.isLoading = false;
    //});
    // Set isLoading = false once the data is ready.
    setTimeout(() => {
      this.filteredCategories = [...this.categories];
      this.isLoading = false;
      this.cdr.detectChanges();
    }, 1500);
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
        c.subcategories.some((s) => s.name.toLowerCase().includes(q)),
    );
  }

  toggleCategory(category: Category): void {
    category.expanded = !category.expanded;
  }

  onEditCategory(category: Category): void {
    this.router.navigate(['/category/create'], {
      queryParams: { id: category.id, mode: 'edit' },
    });
  }

  onEditSubcategory(sub: Subcategory): void {
    this.router.navigate(['/category/create'], {
      queryParams: { id: sub.id, mode: 'edit' },
    });
  }

  onViewCategory(category: Category): void {
    this.router.navigate(['/category/details'], { queryParams: { id: category.id } });
  }

  onViewSubcategory(sub: Subcategory): void {
    this.router.navigate(['/category/details'], { queryParams: { id: sub.id, type: 'sub' } });
  }

  onDeleteCategory(category: Category): void {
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

  onDeleteSubcategory(sub: Subcategory, category: Category): void {
    this.confirmationService.confirm({
      message: `Are you sure you want to delete <strong>${sub.name}</strong>? This action cannot be undone.`,
      header: 'Delete Subcategory',
      icon: 'pi pi-trash',
      acceptLabel: 'Yes, delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        category.subcategories = category.subcategories.filter((s) => s.id !== sub.id);
        this.applyFilters();
      },
    });
  }
}
