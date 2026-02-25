import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';
import { TooltipModule } from 'primeng/tooltip';
import { AutoCompleteModule, AutoCompleteCompleteEvent } from 'primeng/autocomplete';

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
  ],
  templateUrl: './categories-page.html',
  styleUrl: './categories-page.scss',
})
export class CategoriesPage implements OnInit {
  private router = inject(Router);
  navigateToCreateCategory() {
    this.router.navigate(['/category/create']);
  }

  searchSuggestions: string[] = [];
  searchQuery = '';

  onSearch(event: AutoCompleteCompleteEvent): void {
    const query = event.query.toLowerCase();

    // Collect matching category and subcategory names as suggestions
    const suggestions: string[] = [];
    this.categories.forEach((c) => {
      if (c.name.toLowerCase().includes(query)) suggestions.push(c.name);
      c.subcategories.forEach((s) => {
        if (s.name.toLowerCase().includes(query)) suggestions.push(s.name);
      });
    });

    this.searchSuggestions = [...new Set(suggestions)]; // deduplicate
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
    this.filteredCategories = [...this.categories];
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
}
