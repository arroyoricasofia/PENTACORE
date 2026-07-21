import { Component, inject } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { ProductsStore } from '../../../../features/shop/store/products.store';
import { CartStore } from '../../../../features/cart/store/cart.store';
import { BadgeModule } from 'primeng/badge';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-guest-header',
  imports: [
    RouterLink,
    AutoCompleteModule,
    IconFieldModule,
    InputIconModule,
    InputTextModule,
    BadgeModule,
  ],

  templateUrl: './guest-header.html',
  styleUrl: './guest-header.scss',
})
export class GuestHeader {
  protected readonly brandThemeService = inject(BrandThemeService);
  readonly store = inject(ProductsStore);
  readonly cartStore = inject(CartStore);
  private router = inject(Router);

  onSearch(event: Event) {
    const query = (event.target as HTMLInputElement).value;
    this.store.setQuery(query);

    // If query is not empty and not on home page, navigate to home
    if (query.trim() && this.router.url !== '/' && this.router.url !== '/shop') {
      this.router.navigate(['/']);
    }
  }
}
