import { Component, OnInit, inject, effect } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';

import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectButtonModule } from 'primeng/selectbutton';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { TabsModule } from 'primeng/tabs';
import { SkeletonModule } from 'primeng/skeleton';
import { ProductStore } from '../../store/product.store';
import { FluidModule } from 'primeng/fluid';
import { CartStore } from '@cart-store';
import { AuthService } from '../../../../core/services/auth-service';
import { ConfirmationService, MessageService } from 'primeng/api';
import { getImageUrl } from '../../../../core/services/get-image-url';
import { FormatMeasurementPipe } from '../../../../shared/pipes/format-measurement.pipe';
import { Meta, Title } from '@angular/platform-browser';

@Component({
  selector: 'app-product-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputNumberModule,
    SelectButtonModule,
    SelectModule,
    CheckboxModule,
    TabsModule,
    FluidModule,
    SkeletonModule,
    FormatMeasurementPipe,
  ],
  templateUrl: './product-page.html',
  styleUrl: './product-page.scss',
})
export class ProductPage implements OnInit {
  protected readonly store = inject(ProductStore);
  private location = inject(Location);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private cartStore = inject(CartStore);
  private titleService = inject(Title);
  private metaService: Meta = inject(Meta);
  protected authService = inject(AuthService);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  readonly getImageUrl = getImageUrl;

  selectedImage = '';

  constructor() {
    effect(() => {
      const product = this.store.product();
      if (product) {
        this.titleService.setTitle(`${product.name} | Pentacore`);
        this.metaService.updateTag({
          name: 'description',
          content: `${product.description || 'Direct Importer of Premium Quality Laminated Marine Plywood and other Industrial Supplies.'}`,
        });
        this.metaService.updateTag({ property: 'og:title', content: `${product.name} | Pentacore` });
        this.metaService.updateTag({
          property: 'og:description',
          content: `${product.description || 'Direct Importer of Premium Quality Laminated Marine Plywood and other Industrial Supplies.'}`,
        });
      } else {
        this.titleService.setTitle('Product | Pentacore');
        this.metaService.updateTag({
          name: 'description',
          content: 'Direct Importer of Premium Quality Laminated Marine Plywood and other Industrial Supplies.',
        });
        this.metaService.updateTag({ property: 'og:title', content: 'Product | Pentacore' });
        this.metaService.updateTag({
          property: 'og:description',
          content: 'Direct Importer of Premium Quality Laminated Marine Plywood and other Industrial Supplies.',
        });
      }
    });
  }

  ngOnInit() {
    const id = this.route.snapshot.paramMap.get('slug-and-id');
    if (id) {
      this.store.loadProduct(id);
    } else {
      console.warn('[ProductPage] No slug-and-id found in route params');
    }
  }

  setMainImage(img: string) {
    this.selectedImage = img;
  }

  addToCart() {
    const product = this.store.product();
    const variation = this.store.currentVariation();
    if (!product || !variation) {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'Please select all required options.',
        life: 4000,
      });
      return;
    }

    const quantity = this.store.quantity();
    const specs =
      variation.attributeValues?.map(av => ({
        label: av.attribute?.name || 'Attribute',
        value: av.value,
      })) ?? [];

    this.cartStore.addItem({
      productId: product.id,
      categoryId: product.categoryId,
      variationId: variation.id,
      quantity,
      name: product.name,
      price: variation.price ?? product.price ?? 0,
      increment: product.increment ?? 1,
      imageUrl: getImageUrl(variation.image?.url || product.images?.[0]),
      specs,
    });
  }

  buyNow() {
    const product = this.store.product();
    const variation = this.store.currentVariation();
    if (!product || !variation) {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'Please select all required options.',
        life: 4000,
      });
      return;
    }

    if (product.stock <= 0) {
      this.messageService.add({
        severity: 'error',
        summary: 'Error',
        detail: 'Item is out of stock!',
        life: 4000,
      });
      return;
    }

    const quantity = this.store.quantity();
    const specs =
      variation.attributeValues?.map(av => ({
        label: av.attribute?.name || 'Attribute',
        value: av.value,
      })) ?? [];

    this.cartStore.buyNowItem({
      productId: product.id,
      categoryId: product.categoryId,
      variationId: variation.id,
      quantity,
      name: product.name,
      price: variation.price ?? product.price ?? 0,
      increment: product.increment ?? 1,
      imageUrl: getImageUrl(variation.image?.url || product.images?.[0]),
      specs,
    });

    void this.router.navigate(['/cart']);
  }

  navigateToPreviousPage() {
    this.location.back();
  }
}
