import { Component, inject, OnInit } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { SkeletonModule } from 'primeng/skeleton';
import { CartStore } from '@cart-store';

@Component({
  selector: 'app-cart-page',
  standalone: true,
  imports: [CommonModule, FormsModule, ButtonModule, CheckboxModule, SkeletonModule],
  templateUrl: './cart-page.html',
  styleUrl: './cart-page.scss',
})
export class CartPage implements OnInit {
  private titleService = inject(Title);
  private location = inject(Location);
  private router = inject(Router);
  protected readonly store = inject(CartStore);

  ngOnInit(): void {
    this.titleService.setTitle('Cart');
  }

  navigateToPreviousPage() {
    this.location.back();
  }

  navigateToCheckout() {
    if (this.store.loading()) return;
    this.router.navigate(['/checkout']);
  }
}

