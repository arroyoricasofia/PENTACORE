import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, FormArray, ReactiveFormsModule } from '@angular/forms';
import { FloatLabelModule } from 'primeng/floatlabel';
import { InputTextModule } from 'primeng/inputtext';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { EditorModule } from 'primeng/editor';
import { TableModule } from 'primeng/table';
import { SelectModule } from 'primeng/select';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputNumberModule } from 'primeng/inputnumber';
import { FileUploadModule } from 'primeng/fileupload';
import { TreeSelectModule } from 'primeng/treeselect';
import { RadioButtonModule } from 'primeng/radiobutton';
import { AccordionModule } from 'primeng/accordion';
import { ConfirmationService, TreeNode } from 'primeng/api';
import { ActivatedRoute, Router } from '@angular/router';
import { ConfirmDialogModule } from 'primeng/confirmdialog';

interface Thickness {
  name: string;
}

interface Faces {
  name: string;
}

interface UploadedImage {
  file: File;
  preview: string;
  name: string;
}

interface Warehouse {
  name: string;
}

interface UnitOfMeasure {
  code: string;
  name: string;
}

interface AssociatedProduct {
  id: string;
  name: string;
  sku: string;
  price: number;
  category: string;
  image?: string;
}

@Component({
  selector: 'app-create-product',
  imports: [
    ReactiveFormsModule,
    FloatLabelModule,
    InputTextModule,
    CardModule,
    ButtonModule,
    EditorModule,
    TableModule,
    SelectModule,
    ToggleSwitchModule,
    InputGroupAddonModule,
    InputGroupModule,
    InputNumberModule,
    FileUploadModule,
    CommonModule,
    TreeSelectModule,
    RadioButtonModule,
    AccordionModule,
    ConfirmDialogModule,
  ],
  providers: [ConfirmationService],
  templateUrl: './create-product.html',
  styleUrl: './create-product.scss',
})
export class CreateProduct implements OnInit {
  productForm!: FormGroup;
  categories: TreeNode[] = [];
  warehouses: Warehouse[] = [];
  thickness: Thickness[] = [];
  faces: Faces[] = [];
  uploadedImages: UploadedImage[] = [];
  unitsOfMeasure: UnitOfMeasure[] = [];
  allAssociatedProducts: AssociatedProduct[] = [];
  selectedAssociatedProducts: AssociatedProduct[] = [];
  isEditMode = false;
  productId: string | null = null;

  private fb = inject(FormBuilder);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private confirmationService = inject(ConfirmationService);

  ngOnInit() {
    this.productId = this.route.snapshot.queryParamMap.get('id');
    this.isEditMode = this.route.snapshot.queryParamMap.get('mode') === 'edit';

    this.productForm = this.fb.group({
      productName: [''],
      description: [''],
      variations: this.fb.array([]),
      returnPolicy: [''],
      category: [null],
      unitOfMeasure: [null],
      productAvailability: ['available'],
    });

    this.thickness = [
      { name: '1/4 6mm' },
      { name: '2/4 12mm' },
      { name: '3/4 18mm' },
      { name: '1/4 24mm' },
    ];

    this.faces = [{ name: 'Single' }, { name: 'Double' }];

    this.warehouses = [
      { name: 'All Warehouses' },
      { name: 'Warehouse A' },
      { name: 'Warehouse B' },
    ];

    this.categories = [
      {
        key: '0',
        label: 'Category 1',
        children: [
          { key: '0-0', label: 'Subcategory 1-1' },
          { key: '0-1', label: 'Subcategory 1-2' },
        ],
      },
      {
        key: '1',
        label: 'Category 2',
        children: [
          { key: '1-0', label: 'Subcategory 2-1' },
          { key: '1-1', label: 'Subcategory 2-2' },
        ],
      },
    ];

    this.unitsOfMeasure = [
      { code: 'PCS', name: 'Pieces' },
      { code: 'M', name: 'Meters' },
      { code: 'M2', name: 'Square Meters' },
      { code: 'FT', name: 'Feet' },
      { code: 'FT2', name: 'Square Feet' },
      { code: 'KG', name: 'Kilograms' },
      { code: 'LB', name: 'Pounds' },
      { code: 'BOX', name: 'Box' },
      { code: 'SET', name: 'Set' },
    ];

    this.allAssociatedProducts = [
      {
        id: '1',
        name: 'White Melamine Laminated Plywood Edgeband',
        sku: 'EDG01-12M-WHITE-8MM',
        price: 18.0,
        category: 'Edgeband',
        image: 'assets/edgeband-white.jpg',
      },
      {
        id: '2',
        name: 'Oak Melamine Laminated Plywood Edgeband',
        sku: 'EDG01-12M-OAK-8MM',
        price: 20.0,
        category: 'Edgeband',
      },
      {
        id: '3',
        name: 'Grey Melamine Laminated Plywood Edgeband',
        sku: 'EDG01-12M-GREY-8MM',
        price: 19.0,
        category: 'Edgeband',
      },
    ];
    if (this.isEditMode && this.productId) {
      this.loadProduct();
    }

    this.addVariation();
  }

  loadProduct(): void {
    // Replace with your actual service call
    // this.productService.getById(id).subscribe(product => {
    //   this.form.patchValue(product);
    // });

    // Mock example:
    this.productForm.patchValue({
      productName: 'White Marine Plywood',
      category: 'Marine Plywood',
      // ...etc
    });
  }

  get variations(): FormArray {
    return this.productForm.get('variations') as FormArray;
  }

  createVariation(): FormGroup {
    return this.fb.group({
      thickness: [null],
      faces: [null],
      sku: [''],
      price: [null],
      srp: [null],
      available: [true],
      stockAlertLevel: [null],
      stockCriticalLevel: [null],
      image: [null],
      imagePreview: [null],
      isDefault: [false],
    });
  }

  addVariation() {
    this.variations.push(this.createVariation());
  }

  removeVariation(index: number) {
    if (this.variations.length > 1) {
      this.variations.removeAt(index);
    }
  }

  setAsDefault(index: number) {
    this.variations.controls.forEach((control, i) => {
      control.patchValue({ isDefault: i === index });
    });
  }

  get groupedAssociatedProducts() {
    const grouped = this.allAssociatedProducts.reduce(
      (acc, product) => {
        const category = product.category;
        if (!acc[category]) {
          acc[category] = [];
        }
        acc[category].push(product);
        return acc;
      },
      {} as Record<string, AssociatedProduct[]>,
    );

    return Object.keys(grouped).map((category) => ({
      label: category,
      value: category,
      items: grouped[category],
    }));
  }

  onAssociatedProductSelect(event: { value: string }) {
    const product = this.allAssociatedProducts.find((p) => p.id === event.value);
    if (product && !this.selectedAssociatedProducts.find((p) => p.id === product.id)) {
      this.selectedAssociatedProducts.push(product);
    }
  }

  removeAssociatedProduct(productId: string) {
    this.selectedAssociatedProducts = this.selectedAssociatedProducts.filter(
      (p) => p.id !== productId,
    );
  }

  onFileSelect(event: { files: File[] }, rowIndex: number) {
    const file = event.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (e: ProgressEvent<FileReader>) => {
        this.variations.at(rowIndex).patchValue({
          image: file,
          imagePreview: (e.target as FileReader).result,
        });
      };
      reader.readAsDataURL(file);
    }
  }

  removeImage(rowIndex: number) {
    this.variations.at(rowIndex).patchValue({
      image: null,
      imagePreview: null,
    });
  }

  formatSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  }

  onUpload(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files) return;

    const newImages: UploadedImage[] = Array.from(input.files).map((file) => ({
      file,
      name: file.name,
      preview: URL.createObjectURL(file),
    }));

    this.uploadedImages = [...this.uploadedImages, ...newImages];
    input.value = '';
  }

  removeUploadedImage(index: number) {
    URL.revokeObjectURL(this.uploadedImages[index].preview);
    this.uploadedImages.splice(index, 1);
  }

  onSubmit(): void {
    if (this.isEditMode) {
      // call update API
      console.log('Updating product:', this.productId);
    } else {
      // call create API
      console.log('Creating product');
      console.log('Form submitted:', this.productForm.value);
      console.log('Associated Products:', this.selectedAssociatedProducts);
    }
  }

  onCancel(): void {
    this.confirmationService.confirm({
      message: 'Are you sure you want to cancel? All unsaved changes will be lost.',
      header: 'Discard Changes',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, discard',
      rejectLabel: 'Keep editing',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.productForm.reset();
        this.variations.clear();
        this.selectedAssociatedProducts = [];
        this.addVariation();
        this.router.navigate(['/product']);
      },
    });
  }
}
