import { Component, inject, OnInit, ChangeDetectionStrategy, signal, computed, ElementRef, ViewChild, PLATFORM_ID, HostListener, effect } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Meta, Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { PaginatorModule } from 'primeng/paginator';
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
import { ShopFooter } from './shop-footer';
import { getImageUrl } from '../../../../core/services/get-image-url';
import { FormatMeasurementPipe } from '../../../../shared/pipes/format-measurement.pipe';
import { AuthService } from '../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { StoreScrollService } from '../../../../core/services/store-scroll.service';
import { RateLimitService } from '../../../../core/services/rate-limit.service';
import { getDefaultPrice, hasCustomerDiscount, getOriginalRetailPrice } from '../../../../shared/utils/get-default-price';

@Component({
  selector: 'app-shop-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputNumberModule,
    PaginatorModule,
    SkeletonModule,
    MessageModule,
    ChooseOptionsModal,
    ShopFooter,
    FormatMeasurementPipe,
  ],
  templateUrl: './shop-page.html',
  styleUrl: './shop-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShopPage implements OnInit {
  private titleService = inject(Title);
  private metaService: Meta = inject(Meta);
  readonly store = inject(ProductsStore);
  readonly categoryApi = inject(ShopCategoryApi);
  private shopApi = inject(ShopApi);
  protected brandThemeService = inject(BrandThemeService);
  private scrollService = inject(StoreScrollService);
  protected rateLimitService = inject(RateLimitService);
  readonly isRateLimited = this.rateLimitService.isRateLimited;
  readonly rateLimitCountdown = this.rateLimitService.secondsRemaining;
  skeletonItems = Array(5).fill(0);
  readonly ProductType = ProductType;
  readonly getImageUrl = getImageUrl;
  readonly getDefaultPrice = getDefaultPrice;
  readonly hasCustomerDiscount = hasCustomerDiscount;
  readonly getOriginalRetailPrice = getOriginalRetailPrice;
  private messageService = inject(MessageService);
  protected authService = inject(AuthService);

  constructor() {
    effect(() => {
      const isLimited = this.rateLimitService.isRateLimited();
      if (!isLimited && this.store.initialized() && this.store.rateLimitedUntil() !== null) {
        this.store.load(this.store.loadTrigger);
      }
    });
  }

  isCategoryDropdownOpen = false;
  isModalVisible = signal(false);
  selectedProduct = signal<Product | null>(null);
  modalMode = signal<'add-to-cart' | 'buy-now'>('add-to-cart');
  categories = this.categoryApi.categories;
  selectedCategory = computed(() => {
    const slug = this.store.category();
    if (!slug) return null;
    return this.categories().find(c => c.slug === slug) ?? null;
  });
  private router = inject(Router);
  private platformId = inject(PLATFORM_ID);
  pageLinkSize = signal(5);

  @HostListener('window:resize')
  onResize() {
    this.updatePageLinkSize();
  }

  private updatePageLinkSize() {
    if (isPlatformBrowser(this.platformId)) {
      this.pageLinkSize.set(window.innerWidth < 640 ? 3 : 5);
    }
  }

  ngOnInit() {
    this.updatePageLinkSize();
    this.titleService.setTitle(`Shop Products | ${this.brandThemeService.companyName()}`);
    this.loadCategories();

    this.metaService.updateTag({
      name: 'description',
      content: 'Browse our complete catalog of premium quality materials and industrial supplies.',
    });

    this.metaService.updateTag({ property: 'og:title', content: `Shop Products | ${this.brandThemeService.companyName()}` });
    this.metaService.updateTag({
      property: 'og:description',
      content: 'Browse our complete catalog of premium quality materials and industrial supplies.',
    });
  }

  loadCategories() {
    this.categoryApi.getCategories().subscribe({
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

  onPageChange(event: { page?: number }) {
    if (event.page !== undefined) {
      this.store.setPage(event.page + 1);
      this.scrollService.scrollToTop('smooth');
    }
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
