import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, inject, OnDestroy, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, ActivatedRoute } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';
import { TooltipModule } from 'primeng/tooltip';
import { SkeletonModule } from 'primeng/skeleton';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { MessageService, MenuItem } from 'primeng/api';
import { MenuModule } from 'primeng/menu';
import { Subject, Subscription } from 'rxjs';
import { debounceTime } from 'rxjs/operators';
import { CategoriesApiService } from '../../services/categories-api';
import { Category, ItemClass, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

export type AppCategory = Category & {
  expanded?: boolean;
};

@Component({
  selector: 'app-categories-page',
  standalone: true,
  imports: [
    InputGroupModule,
    InputGroupAddonModule,
    InputTextModule,
    ButtonModule,
    FormsModule,
    TooltipModule,
    CommonModule,
    SkeletonModule,
    ConfirmDialogModule,
    ToastModule,
    MenuModule,
  ],
  providers: [MessageService],
  templateUrl: './categories-page.html',
  styleUrl: './categories-page.scss',
})
export class CategoriesPage implements OnInit, OnDestroy {
  private titleService = inject(Title);

  private router = inject(Router);
  private messageService = inject(MessageService);
  private route = inject(ActivatedRoute);
  private categoriesApi = inject(CategoriesApiService);
  protected authService = inject(AuthService);
  protected readonly brandThemeService = inject(BrandThemeService);

  readonly PermissionAction = PermissionAction;
  readonly ItemClass = ItemClass;

  isLoading = true;
  skeletonItems = Array(5); // renders 5 skeleton rows
  private cdr = inject(ChangeDetectorRef);

  navigateToCreateCategory() {
    this.router.navigate(['/category/create']);
  }

  searchQuery = '';
  private searchSubject = new Subject<void>();
  private searchSub?: Subscription;

  categories: AppCategory[] = [];

  ngOnInit(): void {
    this.titleService.setTitle(`Categories | ${this.brandThemeService.companyName()}`);
    this.loadCategories();

    this.searchSub = this.searchSubject.pipe(debounceTime(300)).subscribe(() => {
      this.loadCategories();
    });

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

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
  }

  private loadCategories(): void {
    this.isLoading = true;

    this.categoriesApi.getAll({ search: this.searchQuery.trim() || undefined }).subscribe({
      next: data => {
        this.categories = data;
        this.isLoading = false;
        this.cdr.markForCheck();
      },
      error: err => {
        console.error('Failed to load categories', err);
        this.isLoading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load categories.',
        });
        this.cdr.markForCheck();
      },
    });
  }

  onSearchInput(): void {
    this.searchSubject.next();
  }

  onSearchClear(): void {
    this.searchQuery = '';
    this.loadCategories();
  }

  categoryMenuItems: MenuItem[] = [];
  subcategoryMenuItems: MenuItem[] = [];

  hasSubcategories(category: AppCategory): boolean {
    return !!(category.subCategories && category.subCategories.length > 0);
  }

  toggleCategory(category: AppCategory): void {
    if (!this.hasSubcategories(category)) {
      return;
    }
    category.expanded = !category.expanded;
  }

  onViewCategory(category: AppCategory): void {
    this.router.navigate([`/category/${category.slug}/details`], {
      queryParams: { id: category.id },
    });
  }
}
