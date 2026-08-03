import { Component, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet, Router } from '@angular/router';
import { toObservable } from '@angular/core/rxjs-interop';
import { ButtonModule } from 'primeng/button';
import { CommonModule } from '@angular/common';
import { ProductDetailStore } from '../../store/product-detail.store';

@Component({
  selector: 'app-product-info-container',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, ButtonModule, CommonModule],
  providers: [ProductDetailStore],
  templateUrl: './product-info-container.html',
  styleUrl: './product-info-container.scss',
})
export class ProductInfoContainer {

  private router = inject(Router);
  store = inject(ProductDetailStore);

  id = input.required<string>();

  constructor() {
    this.store.load(toObservable(this.id));
  }

  async navigateToProducts(): Promise<void> {
    await this.router.navigate(['/product']);
  }
}
