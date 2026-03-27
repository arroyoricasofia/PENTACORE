import { Component, inject, OnInit, ChangeDetectionStrategy, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { CarouselModule } from 'primeng/carousel';
import { Router } from '@angular/router';
import { ProductsStore } from '../../store/products.store';
import { ShopCategoryApi } from '../../services/shop-category-api';
import { Category, SubCategory, Product } from '@pentacore/models';
import { SkeletonModule } from 'primeng/skeleton';


@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [CommonModule, FormsModule, ButtonModule, InputNumberModule, CarouselModule, SkeletonModule],
  templateUrl: './home-page.html',
  styleUrl: './home-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage implements OnInit {
  private titleService = inject(Title);
  readonly store = inject(ProductsStore);
  readonly categoryApi = inject(ShopCategoryApi);
  skeletonItems = Array(5).fill(0);

  categories = signal<Category[]>([]);
  showcaseImages: string[] = [
    'https://koala.sh/api/image/v2-7zasf-p6zip.jpg?width=1344&height=768&dream',
    'https://koala.sh/api/image/v2-7zasf-p6zip.jpg?width=1344&height=768&dream',
  ];

  responsiveOptions = [
    { breakpoint: '1024px', numVisible: 1, numScroll: 1 },
    { breakpoint: '768px', numVisible: 1, numScroll: 1 },
  ];

  private router = inject(Router);

  constructor() {
    this.store.load(this.store.loadTrigger);
  }

  ngOnInit() {
    this.titleService.setTitle('Home');
    this.loadCategories();
  }

  loadCategories() {
    this.categoryApi.getCategories().subscribe({
      next: (categories) => {
        this.categories.set(categories);
      },
      error: (err) => console.error('Error loading categories:', err)
    });
  }

  onCategorySelect(category: Category) {
    this.store.setCategory(category.slug);
  }

  onSubCategorySelect(subCategory: SubCategory) {
    this.store.setSubCategory(subCategory.slug);
  }

  viewProduct(product: Product) {
    this.router.navigate(['/product', product.slug]);
  }

}
