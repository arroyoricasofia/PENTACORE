import { Component, OnInit, inject } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { HttpClient } from '@angular/common/http';
import { Title } from '@angular/platform-browser';

// PrimeNG Imports
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectButtonModule } from 'primeng/selectbutton';
import { CheckboxModule } from 'primeng/checkbox';
import { TabsModule } from 'primeng/tabs';

export interface Product {
  id: string;
  name: string;
  stock: number;
  price: number;
  description: string;
  images: string[];
  edgingImage: string;
  sizes: { label: string; value: string }[];
  colors: { name: string; value: string; code: string; image: string }[];
  faces: { label: string; value: string }[];
  thickness: { label: string; value: number }[];
}

// ✅ Fix 1: Extracted Color type so selectColor() can be properly typed instead of using `any`
export type ProductColor = Product['colors'][number];

@Component({
  selector: 'app-product-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputNumberModule,
    SelectButtonModule,
    CheckboxModule,
    TabsModule,
  ],
  templateUrl: './product-page.html',
  styleUrl: './product-page.scss',
})
export class ProductPage implements OnInit {
  private titleService = inject(Title);
  private http = inject(HttpClient);
  private location = inject(Location);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  product: Product | undefined;

  // View State — ✅ Fix 2: Removed all redundant type annotations (inferred from literals)
  selectedImage = '';
  selectedSize = '';
  selectedColor = '';
  selectedFace = '';
  selectedThickness = 0;
  quantity = 10;

  // Edging State
  edgingSelected = false;
  edgingLength = 10;
  edgingCostPerMeter = 18.0;

  ngOnInit() {
    this.titleService.setTitle('Product');
    const productId = this.route.snapshot.paramMap.get('id') || 'default-id';
    this.loadProductData(productId);
  }

  loadProductData(id: string) {
    this.loadMockData(id);
  }

  loadMockData(id: string) {
    const imgWhite =
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcRJJ9yJLueZTuqHfZiDXFnE-kk_cmAAkI7_Gw&s';
    const imgWood = 'https://www.cutmy.co.uk/media/amasty/blog/stacked_plywood_sheets-min.jpeg';
    const imgGrey =
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQd8UTkwPwzgFzSDr7foQOHmzfW6F6FW7uOJg&s';
    const imgSide =
      'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcQUs7xion-0JacgesnJVLlGEFx2kfyfnONY4A&s';

    this.product = {
      id: id,
      name: 'Melamine Laminated Marine Plywood',
      stock: 700,
      price: 1968.0,
      description: `Experience superior durability and a sleek finish with our White Melamine Laminated Marine Plywood. Engineered for high-moisture environments, this plywood features a robust marine-grade core that resists warping and rot. The premium white melamine surface offers a scratch-resistant, easy-to-clean finish perfect for cabinetry, furniture, and interior fit-outs.`,
      images: [imgWhite, imgWood, imgGrey, imgSide],
      edgingImage: 'https://www.worldclasslaminate.com.ph/cdn/shop/products/EBT1.jpg?v=1597050123',
      sizes: [{ label: "4' x 8'", value: '4x8' }],
      colors: [
        { name: 'White', value: 'white', code: '#FFFFFF', image: imgWhite },
        { name: 'Wood Grain', value: 'wood', code: '#8B4513', image: imgWood },
        { name: 'Grey', value: 'grey', code: '#808080', image: imgGrey },
      ],
      faces: [
        { label: 'Double Faced', value: 'double' },
        { label: 'Single Faced', value: 'single' },
      ],
      thickness: [
        { label: '8 mm', value: 8 },
        { label: '18 mm', value: 18 },
      ],
    };
    this.initializeViewState();
  }

  initializeViewState() {
    if (!this.product) return;
    this.selectedImage = this.product.images[0];
    if (this.product.sizes.length) this.selectedSize = this.product.sizes[0].value;
    if (this.product.colors.length) this.selectedColor = this.product.colors[0].value;
    if (this.product.faces.length) this.selectedFace = this.product.faces[0].value;
    if (this.product.thickness.length) this.selectedThickness = this.product.thickness[0].value;
  }

  setMainImage(img: string) {
    this.selectedImage = img;
  }

  // ✅ Fix 3: Replaced `any` with the extracted `ProductColor` type
  selectColor(color: ProductColor) {
    this.selectedColor = color.value;
    this.setMainImage(color.image);
  }

  getTotalEdgingCost(): number {
    return this.edgingLength * this.edgingCostPerMeter;
  }

  addToWishlist() {
    alert('Success: Item added to your Wishlist!');
  }

  addToCart() {
    if (!this.product) return;
    if (this.product.stock <= 0) {
      alert('Error: Item is out of stock!');
      return;
    }
    if (this.quantity > this.product.stock) {
      alert(`Error: We only have ${this.product.stock} items available.`);
      return;
    }
    this.product.stock -= this.quantity;
    alert(
      `Success! Added ${this.quantity} item(s) to Cart.\nRemaining Stock: ${this.product.stock}`
    );
    console.log('Cart Payload:', {
      productId: this.product.id,
      quantity: this.quantity,
      color: this.selectedColor,
      edging: this.edgingSelected ? this.edgingLength : 0,
    });
  }

  buyNow() {
    if (!this.product) return;
    if (this.product.stock <= 0) {
      alert('Error: Item is out of stock!');
      return;
    }
    this.product.stock -= this.quantity;
    this.router.navigate(['checkout']);
  }

  navigateToPreviousPage() {
    this.location.back();
  }
}
