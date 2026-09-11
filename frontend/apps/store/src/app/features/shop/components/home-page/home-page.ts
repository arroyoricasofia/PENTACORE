import { Component, inject, OnInit, ChangeDetectionStrategy, signal, computed, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import {Meta, Title} from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { CarouselModule } from 'primeng/carousel';
import { Router } from '@angular/router';
import { ProductsStore } from '../../store/products.store';
import { ShopCategoryApi } from '../../services/shop-category-api';
import { ShopApi } from '../../services/shop-api';
import { Category, SubCategory, Product, ProductType } from '@pentacore/models';
import { SkeletonModule } from 'primeng/skeleton';
import { MessageService } from 'primeng/api';
import { MessageModule } from 'primeng/message';
import {
  ChooseOptionsModal,
} from '../choose-options-modal/choose-options-modal';
import { ShopFooter } from '../shop-page/shop-footer';
import { InfiniteScrollDirective } from '../../../../shared/directives/infinite-scroll.directive';
import { getImageUrl } from '../../../../core/services/get-image-url';
import { FormatMeasurementPipe } from '../../../../shared/pipes/format-measurement.pipe';
import { AuthService } from '../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { getDefaultPrice, hasCustomerDiscount, getOriginalRetailPrice } from '../../../../shared/utils/get-default-price';

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputNumberModule,
    CarouselModule,
    SkeletonModule,
    MessageModule,
    ChooseOptionsModal,
    ShopFooter,
    InfiniteScrollDirective,
    FormatMeasurementPipe,
  ],
  templateUrl: './home-page.html',
  styleUrl: './home-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HomePage implements OnInit {
  private titleService = inject(Title);
  private metaService: Meta = inject(Meta);
  readonly store = inject(ProductsStore);
  readonly categoryApi = inject(ShopCategoryApi);
  private shopApi = inject(ShopApi);
  protected brandThemeService = inject(BrandThemeService);
  skeletonItems = Array(5).fill(0);
  readonly ProductType = ProductType;
  readonly getImageUrl = getImageUrl;
  readonly getDefaultPrice = getDefaultPrice;
  readonly hasCustomerDiscount = hasCustomerDiscount;
  readonly getOriginalRetailPrice = getOriginalRetailPrice;
  private messageService = inject(MessageService);
  protected authService = inject(AuthService);

  isCategoryDropdownOpen = false;
  isModalVisible = signal(false);
  selectedProduct = signal<Product | null>(null);
  modalMode = signal<'add-to-cart' | 'buy-now'>('add-to-cart');
  categories = signal<Category[]>([]);
  selectedCategory = computed(() => {
    const slug = this.store.category();
    if (!slug) return null;
    return this.categories().find(c => c.slug === slug) ?? null;
  });
  showcaseImages: string[] = [
    'https://koala.sh/api/image/v2-7zasf-p6zip.jpg?width=1344&height=768&dream',
    'https://koala.sh/api/image/v2-7zasf-p6zip.jpg?width=1344&height=768&dream',
  ];

  responsiveOptions = [
    { breakpoint: '1024px', numVisible: 1, numScroll: 1 },
    { breakpoint: '768px', numVisible: 1, numScroll: 1 },
    { breakpoint: '480px', numVisible: 1, numScroll: 1 },
  ];

  private router = inject(Router);

  ngOnInit() {
    this.titleService.setTitle(`Shop Products | ${this.brandThemeService.companyName()}`);
    this.loadCategories();

    this.metaService.updateTag({
      name: 'description',
      content: 'Direct Importer of Premium Quality Laminated Marine Plywood and other Industrial Supplies.',
    });

    this.metaService.updateTag({ property: 'og:title', content: `Shop Products | ${this.brandThemeService.companyName()}` });
    this.metaService.updateTag({
      property: 'og:description',
      content: 'Direct Importer of Premium Quality Laminated Marine Plywood and other Industrial Supplies.',
    });
  }

  loadCategories() {
    this.categoryApi.getCategories().subscribe({
      next: categories => {
        this.categories.set(categories);
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Categories Unavailable',
          detail: 'Unable to load product categories right now. Please try again.',
        });
      },
    });
  }

  @ViewChild('categoryChipsTrack') categoryChipsTrack?: ElementRef<HTMLElement>;
  @ViewChild('subCategoryChipsTrack') subCategoryChipsTrack?: ElementRef<HTMLElement>;

  toggleCategoryDropdown() {
    this.isCategoryDropdownOpen = !this.isCategoryDropdownOpen;
  }

  selectCategoryChip(slug: string | null) {
    if (this.store.category() === slug && slug !== null) {
      this.store.setCategory(null);
    } else {
      this.store.setCategory(slug);
    }
    this.isCategoryDropdownOpen = false;
  }

  selectSubCategoryChip(slug: string | null) {
    if (this.store.subCategory() === slug && slug !== null) {
      this.store.setSubCategory(null);
    } else {
      this.store.setSubCategory(slug);
    }
  }

  scrollCategoryChips(direction: 'left' | 'right') {
    const el = this.categoryChipsTrack?.nativeElement;
    if (el) {
      const scrollAmount = direction === 'left' ? -220 : 220;
      el.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  }

  scrollSubCategoryChips(direction: 'left' | 'right') {
    const el = this.subCategoryChipsTrack?.nativeElement;
    if (el) {
      const scrollAmount = direction === 'left' ? -180 : 180;
      el.scrollBy({ left: scrollAmount, behavior: 'smooth' });
    }
  }

  onCategorySelect(category: Category) {
    if (this.store.category() === category.slug) {
      if (this.store.subCategory()) {
        this.store.setSubCategory(null);
      } else {
        this.store.setCategory(null);
      }
    } else {
      this.store.setCategory(category.slug);
    }
    if (!category.subCategories || category.subCategories.length === 0) {
      this.isCategoryDropdownOpen = false;
    }
  }

  onSubCategorySelect(subCategory: SubCategory) {
    if (this.store.subCategory() === subCategory.slug) {
      this.store.setSubCategory(null);
    } else {
      this.store.setSubCategory(subCategory.slug);
    }
    this.isCategoryDropdownOpen = false;
  }

  viewProduct(product: Product) {
    this.router.navigate(['/product', product.slug]);
  }

  openVariantModal(product: Product, mode: 'add-to-cart' | 'buy-now') {
    this.modalMode.set(mode);

    this.shopApi.getProduct(product.slug).subscribe({
      next: fullProduct => {
        this.selectedProduct.set(fullProduct);
        this.isModalVisible.set(true);
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Product Unavailable',
          detail: 'Unable to load the selected product details right now.',
        });
      },
    });
  }

  proceedToCheckout() {
    this.isModalVisible.set(false);
    this.selectedProduct.set(null);

    setTimeout(() => {
      void this.router.navigate(['/cart']);
    });
  }
}
