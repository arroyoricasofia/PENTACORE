import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { EditorModule } from 'primeng/editor';
import { FileUploadModule } from 'primeng/fileupload';
import { TagModule } from 'primeng/tag';
import { DividerModule } from 'primeng/divider';
import { TooltipModule } from 'primeng/tooltip';

import { ProductVariation } from '../create-product';
import { ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';

import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';

interface GalleryImage {
  id: number;
  src: string;
  isDefault: boolean;
}
@Component({
  selector: 'app-create-product-details',
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    InputNumberModule,
    EditorModule,
    FileUploadModule,
    TagModule,
    DividerModule,
    TooltipModule,
    ConfirmDialogModule,
    ToastModule,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './create-product-details.html',
  styleUrl: './create-product-details.scss',
})
export class CreateProductDetails implements OnInit {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  // Data received from Page 1 via router state
  productName = '';
  category: { label: string; value: string } | null = null;
  subcategory: { label: string; value: string } | null = null;
  variations: ProductVariation[] = [];

  // Page 2 local state
  description = '';
  returnPolicy = '';
  galleryImages: GalleryImage[] = [];
  private nextImgId = 1;

  isEditMode = false;
  productId: string | null = null;

  ngOnInit(): void {
    this.isEditMode = this.route.snapshot.queryParamMap.get('mode') === 'edit';
    this.productId = this.route.snapshot.queryParamMap.get('id');
    const state = history.state as {
      productName?: string;
      category?: { label: string; value: string } | null;
      subcategory?: { label: string; value: string } | null;
      variations?: ProductVariation[];
    };

    if (!state?.variations?.length) {
      // Nothing passed — send user back to Page 1
      this.router.navigate(['../'], { relativeTo: this.route });
      return;
    }

    this.productName = state.productName ?? '';
    this.category = state.category ?? null;
    this.subcategory = state.subcategory ?? null;
    this.variations = state.variations;

    if (this.isEditMode && this.productId) {
      this.loadExistingDetails(this.productId);
    }
  }

  private loadExistingDetails(id: string): void {
    // TODO: replace with real API call
    // this.productService.getDetails(id).subscribe(data => {
    //   this.description  = data.description;
    //   this.returnPolicy = data.returnPolicy;
    //   this.galleryImages = data.images.map(...);
    // });
    console.log('Loading existing details for product:', id);
  }

  get info() {
    return {
      productName: this.productName,
      category: this.category,
      subcategory: this.subcategory,
      variations: this.variations,
    };
  }

  onImagesSelected(event: { files: File[] }): void {
    event.files.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e: ProgressEvent<FileReader>) => {
        this.galleryImages.push({
          id: this.nextImgId++,
          src: e.target?.result as string,
          isDefault: this.galleryImages.length === 0,
        });
      };
      reader.readAsDataURL(file);
    });
  }

  setDefaultImage(id: number): void {
    this.galleryImages.forEach((img) => (img.isDefault = img.id === id));
  }

  removeImage(id: number): void {
    const idx = this.galleryImages.findIndex((img) => img.id === id);
    if (idx === -1) return;
    const wasDefault = this.galleryImages[idx].isDefault;
    this.galleryImages.splice(idx, 1);
    if (wasDefault && this.galleryImages.length) {
      this.galleryImages[0].isDefault = true;
    }
  }

  onCancel(): void {
    this.confirmationService.confirm({
      message: this.isEditMode
        ? 'Are you sure you want to cancel? All unsaved changes will be lost.'
        : 'Are you sure you want to cancel? The product will not be created.',
      header: this.isEditMode ? 'Discard Changes' : 'Cancel Creation',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, discard',
      rejectLabel: 'Keep editing',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.router.navigate(['../'], {
          relativeTo: this.route,
          queryParams: this.isEditMode ? { id: this.productId, mode: 'edit' } : {},
          state: {
            productName: this.productName,
            category: this.category,
            subcategory: this.subcategory,
            variations: this.variations,
          },
        });
      },
    });
  }

  onSaveAndFinish(): void {
    const payload = {
      productName: this.productName,
      category: this.category,
      subcategory: this.subcategory,
      variations: this.variations,
      description: this.description,
      returnPolicy: this.returnPolicy,
      images: this.galleryImages.map((img) => ({
        src: img.src,
        isDefault: img.isDefault,
      })),
    };
    console.log('Save product:', payload);
    if (this.isEditMode) {
      // TODO: this.productService.update(this.productId, payload).subscribe(...)
      console.log('Updating product:', this.productId, payload);
      this.router.navigate(['../../'], {
        relativeTo: this.route,
        queryParams: { toast: 'updated' },
      });
    } else {
      // TODO: this.productService.create(payload).subscribe(...)
      console.log('Saving product details:', payload);
      this.router.navigate(['../../'], {
        relativeTo: this.route,
        queryParams: { toast: 'created' },
      });
    }
  }
}
