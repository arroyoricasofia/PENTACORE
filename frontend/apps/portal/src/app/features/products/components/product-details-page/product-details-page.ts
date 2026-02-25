import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { TableModule } from 'primeng/table';
import { TooltipModule } from 'primeng/tooltip';
import { Tabs } from 'primeng/tabs';
import { TabList } from 'primeng/tabs';
import { Tab } from 'primeng/tabs';
import { TabPanels } from 'primeng/tabs';
import { TabPanel } from 'primeng/tabs';

interface ProductVariant {
  id: string;
  name: string;
  sku: string;
  price: number;
  stock: number;
  status: 'Active' | 'Inactive';
  image: string;
}

interface AssociatedProduct {
  id: string;
  name: string;
  sku: string;
  price: number;
  status: 'Active' | 'Inactive';
  image: string;
}

interface ProductDetail {
  id: string;
  name: string;
  mainCategory: string;
  subcategory: string;
  status: 'Active' | 'Inactive';
  totalStock: number;
  totalValue: number;
  description: string;
  images: string[];
  variants: ProductVariant[];
  associatedProducts: AssociatedProduct[];
}

@Component({
  selector: 'app-product-details-page',
  imports: [
    CommonModule,
    ButtonModule,
    TagModule,
    TableModule,
    TooltipModule,
    Tabs,
    TabList,
    Tab,
    TabPanels,
    TabPanel,
  ],
  templateUrl: './product-details-page.html',
  styleUrl: './product-details-page.scss',
})
export class ProductDetailsPage implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  activeTab = 'variants';
  selectedImageIndex = 0;
  productId: string | null = null;

  // Mock data — replace with actual API call using productId
  product: ProductDetail = {
    id: '1',
    name: 'Oak Melamine Laminated Plywood',
    mainCategory: 'Marine Plywood',
    subcategory: 'Woodgrains',
    status: 'Active',
    totalStock: 555,
    totalValue: 123456,
    description: '',
    images: [
      'assets/images/plywood.jpg',
      'assets/images/plywood.jpg',
      'assets/images/plywood.jpg',
      'assets/images/plywood.jpg',
      'assets/images/plywood.jpg',
    ],
    variants: [
      {
        id: 'v1',
        name: '4 × 8 ft, 12mm, Single-faced',
        sku: 'MP01-4X8-OAK-12MM-SF',
        price: 1950,
        stock: 150,
        status: 'Active',
        image: 'assets/images/plywood.jpg',
      },
    ],
    associatedProducts: [
      {
        id: 'ap1',
        name: 'White Melamine Laminated Plywood Edgeband',
        sku: 'EDG01-12M-WHITE-8MM',
        price: 18,
        status: 'Active',
        image: 'assets/images/edgeband.jpg',
      },
    ],
  };

  ngOnInit(): void {
    this.productId = this.route.snapshot.queryParamMap.get('id');
    // TODO: fetch product by this.productId from your service
  }

  onEdit(): void {
    this.router.navigate(['/product/create'], {
      queryParams: { id: this.productId, mode: 'edit' },
    });
  }

  onEditDescription(): void {
    this.router.navigate(['/product/create'], {
      queryParams: { id: this.productId, mode: 'edit_description' },
    });
  }

  onAddVariation(): void {
    console.log('Add variation');
  }

  onEditVariant(variant: ProductVariant): void {
    this.router.navigate(['/product/create'], {
      queryParams: { id: this.productId, mode: 'edit_variant', variantId: variant.id },
    });
  }

  onAddAssociated(): void {
    console.log('Add associated product');
  }

  onEditAssociated(ap: AssociatedProduct): void {
    this.router.navigate(['/product/create'], {
      queryParams: { id: this.productId, mode: 'edit_associated', associatedProductId: ap.id },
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
    const base = {
      fontSize: '0.75rem',
      padding: '0.25rem 0.75rem',
      borderRadius: '1rem',
      fontWeight: '500',
      border: 'none',
    };
    switch (status) {
      case 'Active':
        return { ...base, backgroundColor: '#cbffde', color: '#15845d' };
      case 'Inactive':
        return { ...base, backgroundColor: '#d8d9dc', color: '#374151' };
      default:
        return base;
    }
  }

  navigateToProducts(): void {
    this.router.navigate(['/product']);
  }
}
