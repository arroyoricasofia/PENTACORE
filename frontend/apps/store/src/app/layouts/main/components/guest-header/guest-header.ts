import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
import { ProductsStore } from '../../../../features/shop/store/products.store';
import { CartStore } from '../../../../features/cart/store/cart.store';
import { BadgeModule } from 'primeng/badge';


@Component({
  selector: 'app-guest-header',
  imports: [RouterLink, AutoCompleteModule, IconFieldModule, InputIconModule, InputTextModule, BadgeModule],

  templateUrl: './guest-header.html',
  styleUrl: './guest-header.scss',
})
export class GuestHeader {
  readonly store = inject(ProductsStore);
  readonly cartStore = inject(CartStore);


  onSearch(event: Event) {
    const query = (event.target as HTMLInputElement).value;
    this.store.setQuery(query);
  }
}

