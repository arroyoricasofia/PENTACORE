import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { ConfirmationService, TreeNode } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { AutoCompleteCompleteEvent } from 'primeng/autocomplete';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { ActivatedRoute } from '@angular/router';
import { TreeSelectModule } from 'primeng/treeselect';

interface ProductVariant {
  id: string;
  name: string;
  sku: string;
  price: number;
  stock: number;
  status: 'Active' | 'Inactive';
  image: string;
  isDefault?: boolean;
}

interface Product {
  id: string;
  name: string;
  category: string;
  subcategory: string;
  minPrice: number;
  maxPrice: number;
  stock: number;
  status: 'Active' | 'Inactive';
  image: string;
  variants: ProductVariant[];
  showVariants?: boolean;
}

@Component({
  selector: 'app-products-page',
  imports: [
    ButtonModule,
    InputGroupModule,
    InputGroupAddonModule,
    CommonModule,
    SelectModule,
    TagModule,
    FormsModule,
    InputTextModule,
    ConfirmDialogModule,
    PaginatorModule,
    AutoCompleteModule,
    ToastModule,
    TreeSelectModule,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './products-page.html',
  styleUrl: './products-page.scss',
})
export class ProductsPage implements OnInit {
  pageSize = 10;
  currentPage = 0;
  paginatedProducts: Product[] = [];

  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private route = inject(ActivatedRoute);

  private router = inject(Router);
  searchQuery = '';
  searchSuggestions: string[] = [];

  categoryOptions: TreeNode[] = [
    {
      key: 'marine-plywood',
      label: 'Marine Plywood',
      children: [
        { key: 'plain-colors', label: 'Plain Colors' },
        { key: 'natural-colors', label: 'Natural Colors' },
      ],
    },
    {
      key: 'hardwood',
      label: 'Hardwood',
      children: [
        { key: 'oak', label: 'Oak' },
        { key: 'teak', label: 'Teak' },
      ],
    },
    {
      key: 'softwood',
      label: 'Softwood',
      children: [
        { key: 'pine', label: 'Pine' },
        { key: 'cedar', label: 'Cedar' },
      ],
    },
  ];

  selectedCategory: TreeNode | null = null;

  statusOptions = [
    { label: 'All Status', value: null },
    { label: 'Active', value: 'Active' },
    { label: 'Inactive', value: 'Inactive' },
  ];

  sortOptions = [
    { label: 'A-Z', value: 'az' },
    { label: 'Z-A', value: 'za' },
    { label: 'Price: Low to High', value: 'price_asc' },
    { label: 'Price: High to Low', value: 'price_desc' },
  ];

  selectedStatus: string | null = null;
  selectedSort = 'az';

  products: Product[] = [
    {
      id: '1',
      name: 'White Marine Plywood',
      category: 'Marine Plywood',
      subcategory: 'Plain Colors',
      minPrice: 1950,
      maxPrice: 1968,
      stock: 150,
      status: 'Active',
      image: 'assets/images/plywood.jpg',
      showVariants: true,
      variants: [
        {
          id: 'v1',
          name: '4 × 8 ft, 8 mm',
          sku: 'MP01-4X8-WHITE-8MM',
          price: 1968,
          stock: 50,
          status: 'Active',
          image: 'assets/images/plywood.jpg',
          isDefault: true,
        },
        {
          id: 'v2',
          name: '4 × 8 ft, 12 mm',
          sku: 'MP01-4X8-WHITE-12MM',
          price: 1950,
          stock: 100,
          status: 'Active',
          image: 'assets/images/plywood.jpg',
        },
      ],
    },
    {
      id: '2',
      name: 'Brown Marine Plywood',
      category: 'Marine Plywood',
      subcategory: 'Natural Colors',
      minPrice: 1800,
      maxPrice: 2100,
      stock: 200,
      status: 'Active',
      image: 'assets/images/plywood-brown.jpg',
      showVariants: false,
      variants: [
        {
          id: 'v3',
          name: '4 × 8 ft, 6 mm',
          sku: 'MP02-4X8-BROWN-6MM',
          price: 1800,
          stock: 80,
          status: 'Active',
          image: 'assets/images/plywood-brown.jpg',
          isDefault: true,
        },
        {
          id: 'v4',
          name: '4 × 8 ft, 18 mm',
          sku: 'MP02-4X8-BROWN-18MM',
          price: 2100,
          stock: 120,
          status: 'Inactive',
          image: 'assets/images/plywood-brown.jpg',
        },
      ],
    },
  ];

  filteredProducts: Product[] = [];

  ngOnInit(): void {
    this.applyFilters();
    this.updatePagination();

    this.categoryOptions.forEach((parent) => {
      parent.children?.forEach((child) => {
        child.parent = parent;
      });
    });

    const toast = this.route.snapshot.queryParamMap.get('toast');
    if (toast === 'created') {
      setTimeout(() => {
        this.messageService.add({
          severity: 'success',
          summary: 'Product Created',
          detail: 'The product has been created successfully.',
          life: 4000,
        });
      }, 300);
      this.router.navigate([], { replaceUrl: true });
    }
  }

  applyFilters(): void {
    this.filteredProducts = this.products.filter((product) => {
      const matchesSearch =
        !this.searchQuery ||
        product.name.toLowerCase().includes(this.searchQuery.toLowerCase()) ||
        product.category.toLowerCase().includes(this.searchQuery.toLowerCase());

      let matchesCategory = true;
      if (this.selectedCategory) {
        const selected = this.selectedCategory;
        if (selected.children?.length) {
          // Parent selected — match on category only
          matchesCategory = product.category === selected.label;
        } else {
          // Child selected — match on both category (parent label) and subcategory
          matchesCategory =
            product.category === selected.parent?.label && product.subcategory === selected.label;
        }
      }

      const matchesStatus = !this.selectedStatus || product.status === this.selectedStatus;

      return matchesSearch && matchesCategory && matchesStatus;
    });

    switch (this.selectedSort) {
      case 'az':
        this.filteredProducts.sort((a, b) => a.name.localeCompare(b.name));
        break;
      case 'za':
        this.filteredProducts.sort((a, b) => b.name.localeCompare(a.name));
        break;
      case 'price_asc':
        this.filteredProducts.sort((a, b) => a.minPrice - b.minPrice);
        break;
      case 'price_desc':
        this.filteredProducts.sort((a, b) => b.maxPrice - a.maxPrice);
        break;
    }

    this.currentPage = 0;
    this.updatePagination();
  }

  toggleVariants(product: Product): void {
    product.showVariants = !product.showVariants;
  }

  onCreateProduct(): void {
    console.log('Create Product clicked');
    this.router.navigate(['/product/create']);
  }

  onEditProduct(product: Product): void {
    this.router.navigate(['/product/create'], {
      queryParams: { id: product.id, mode: 'edit' },
    });
  }

  onViewDetails(product: Product): void {
    console.log('View details:', product.id);
    this.router.navigate(['/product/details'], { queryParams: { id: product.id } });
  }

  onDeleteProduct(product: Product): void {
    this.confirmationService.confirm({
      message: `Are you sure you want to delete <strong>${product.name}</strong>? This action cannot be undone.`,
      header: 'Delete Product',
      icon: 'pi pi-trash',
      acceptLabel: 'Yes, delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        // Replace with your actual delete service call:
        // this.productService.delete(product.id).subscribe(() => { ... });
        this.products = this.products.filter((p) => p.id !== product.id);
        this.applyFilters();
      },
    });
  }

  formatPrice(price: number): string {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency: 'PHP',
      minimumFractionDigits: 2,
    }).format(price);
  }

  getStatusStyle(status: string): Record<string, string> {
    const baseStyle = {
      fontSize: '0.75rem',
      padding: '0.35rem 0.75rem',
      borderRadius: '1rem',
      fontWeight: '500',
      border: 'none',
    };

    switch (status) {
      case 'Active':
        return { ...baseStyle, backgroundColor: '#cbffde', color: '#15845d' };
      case 'Inactive':
        return { ...baseStyle, backgroundColor: '#d8d9dc', color: '#374151' };
      default:
        return baseStyle;
    }
  }

  updatePagination(): void {
    const start = this.currentPage * this.pageSize;
    this.paginatedProducts = this.filteredProducts.slice(start, start + this.pageSize);
  }

  onPageChange(event: PaginatorState): void {
    this.currentPage = event.page ?? 0;
    this.pageSize = event.rows ?? 10;
    this.updatePagination();
  }

  onSearch(event: AutoCompleteCompleteEvent) {
    const query = event.query.toLowerCase();

    this.searchSuggestions = this.products
      .filter((p) => p.name.toLowerCase().includes(query))
      .map((p) => p.name);

    this.applyFilters();
  }

  onSearchClear() {
    this.searchQuery = '';
    this.applyFilters();
  }
}
