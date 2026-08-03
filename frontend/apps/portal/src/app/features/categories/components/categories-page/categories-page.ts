import { Title } from '@angular/platform-browser';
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
import { ToastModule } from 'primeng/toast';
import { MessageService, MenuItem } from 'primeng/api';
import { MenuModule } from 'primeng/menu';
import { ActivatedRoute } from '@angular/router';
import { CategoriesApiService } from '../../services/categories-api';
import { Category, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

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
  providers: [MessageService],
  templateUrl: './categories-page.html',
  styleUrl: './categories-page.scss',
})
export class CategoriesPage implements OnInit {
  private titleService = inject(Title);

  private router = inject(Router);
  private messageService = inject(MessageService);
  private route = inject(ActivatedRoute);
  private categoriesApi = inject(CategoriesApiService);
  protected authService = inject(AuthService);
  protected readonly brandThemeService = inject(BrandThemeService);

  readonly PermissionAction = PermissionAction;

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
    this.categories.forEach(c => {
      if (c.name.toLowerCase().includes(query)) suggestions.push(c.name);
      if (c.subCategories) {
        c.subCategories.forEach(s => {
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
    this.titleService.setTitle(`Categories | ${this.brandThemeService.companyName()}`);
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
      next: data => {
        this.categories = data;
        this.filteredCategories = [...data];
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: err => {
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
      c =>
        c.name.toLowerCase().includes(q) ||
        c.subCategories?.some(s => s.name.toLowerCase().includes(q))
    );
  }

  categoryMenuItems: MenuItem[] = [];
  subcategoryMenuItems: MenuItem[] = [];

  toggleCategory(category: AppCategory): void {
    category.expanded = !category.expanded;
  }

  onViewCategory(category: AppCategory): void {
    this.router.navigate([`/category/${category.slug}/details`], {
      queryParams: { id: category.id },
    });
  }
}
