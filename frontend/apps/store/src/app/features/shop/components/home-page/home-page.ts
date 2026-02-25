import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { CarouselModule } from 'primeng/carousel';
import { Router } from '@angular/router';

// ---------------------------------------------------------------------------
// 1. DATA INTERFACES
// ---------------------------------------------------------------------------
interface Product {
  id: number;
  name: string;
  srp: number;
  price: number;
  image: string;
  variant: string;
  stock: number; // Replaced quantity logic with stock count
}

interface Category {
  name: string;
  expanded: boolean;
  subcategories: string[];
}

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [CommonModule, FormsModule, ButtonModule, InputNumberModule, CarouselModule],
  templateUrl: './home-page.html',
  styleUrl: './home-page.scss',
})
export class HomePage implements OnInit {
  // -------------------------------------------------------------------------
  // 2. COMPONENT STATE
  // -------------------------------------------------------------------------
  categories: Category[] = [];
  products: Product[] = [];
  showcaseImages: string[] = [];
  isLoading = false;

  // Carousel Settings
  responsiveOptions = [
    { breakpoint: '1024px', numVisible: 1, numScroll: 1 },
    { breakpoint: '768px', numVisible: 1, numScroll: 1 },
  ];

  private router = inject(Router);

  // -------------------------------------------------------------------------
  // 3. LIFECYCLE HOOK
  // -------------------------------------------------------------------------
  ngOnInit() {
    this.loadData();
  }

  // -------------------------------------------------------------------------
  // 4. DATA LOADER
  // -------------------------------------------------------------------------
  loadData() {
    this.isLoading = true;

    // --- A. REAL API LOGIC (Keep commented until backend is ready) ---
    /*
    this.http.get<any>('YOUR_API_ENDPOINT').subscribe({
      next: (response) => {
        this.categories = response.categories;
        this.products = response.products;
        this.isLoading = false;
      },
      error: () => this.loadMockData()
    });
    */

    // --- B. MOCK DATA (Loads instantly for now) ---
    this.loadMockData();
  }

  private loadMockData() {
    this.categories = this.MOCK_DB.categories;
    this.showcaseImages = this.MOCK_DB.showcaseImages;
    this.products = this.MOCK_DB.products;
    this.isLoading = false;
  }

  // -------------------------------------------------------------------------
  // 5. NAVIGATION HANDLER
  // -------------------------------------------------------------------------
  viewProduct(product: Product) {
    // Creates a slug like: "dark-grey-plywood-1"
    const slug = product.name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9\s-]/g, '')
      .replace(/\s+/g, '-');

    const slugAndId = `${slug}-${product.id}`;

    this.router.navigate(['/product', slugAndId]);
  }

  // -------------------------------------------------------------------------
  // 6. MOCK DATABASE (With Stock Numbers)
  // -------------------------------------------------------------------------
  private readonly MOCK_DB = {
    categories: [
      {
        name: 'Marine Plywood',
        expanded: true,
        subcategories: ['Melamine Laminated Marine Plywood', 'Wood Grain', 'Plain'],
      },
      { name: 'PVC Board', expanded: false, subcategories: [] },
      { name: 'Medium Density Fiberboard', expanded: false, subcategories: [] },
      { name: 'HPL Laminate', expanded: false, subcategories: [] },
      { name: 'PVC Edgeband', expanded: false, subcategories: [] },
    ],
    showcaseImages: [
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRJJ9yJLueZTuqHfZiDXFnE-kk_cmAAkI7_Gw&s',
      'https://www.cutmy.co.uk/media/amasty/blog/stacked_plywood_sheets-min.jpeg',
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQUs7xion-0JacgesnJVLlGEFx2kfyfnONY4A&s',
      'https://www.worldclasslaminate.com.ph/cdn/shop/products/EBT1.jpg?v=1597050123',
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQd8UTkwPwzgFzSDr7foQOHmzfW6F6FW7uOJg&s',
    ],
    products: [
      {
        id: 1,
        name: 'Dark Grey Melamine Laminated Marine Plywood',
        srp: 1950.0,
        price: 1950.0,
        image:
          'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRJJ9yJLueZTuqHfZiDXFnE-kk_cmAAkI7_Gw&s',
        variant: 'Dark Grey',
        stock: 200,
      },
      {
        id: 2,
        name: 'Light Grey Melamine Laminated Marine Plywood',
        srp: 1950.0,
        price: 1950.0,
        image:
          'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQUs7xion-0JacgesnJVLlGEFx2kfyfnONY4A&s',
        variant: 'Light Grey',
        stock: 200,
      },
      {
        id: 3,
        name: 'White Melamine Laminated Marine Plywood',
        srp: 1950.0,
        price: 1950.0,
        image:
          'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRWmTSB-_UYmk-vSIVR_IbbO-B9aly1l88RLQ&s',
        variant: 'White',
        stock: 200,
      },
      {
        id: 4,
        name: 'Black Wood Grain Marine Plywood',
        srp: 2100.0,
        price: 2050.0,
        image:
          'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQd8UTkwPwzgFzSDr7foQOHmzfW6F6FW7uOJg&s',
        variant: 'Black Wood',
        stock: 0, // Test for "Out of Stock" styling
      },
      {
        id: 5,
        name: 'Oak Finish Marine Plywood',
        srp: 2200.0,
        price: 2150.0,
        image:
          'https://cdn.cebuhomebuilders.com/q:i/r:0/wp:1/w:400/u:https://cebuhomebuilders.com/wp-content/uploads/2005871-a.jpg',
        variant: 'Oak',
        stock: 45,
      },
      {
        id: 6,
        name: 'Maple Texture Marine Plywood',
        srp: 2000.0,
        price: 1980.0,
        image:
          'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcS3XJ_Lnj4rV4LHQNJ3RDKce7mdKvHPZpqYWw&s',
        variant: 'Maple',
        stock: 12,
      },
    ],
  };
}
