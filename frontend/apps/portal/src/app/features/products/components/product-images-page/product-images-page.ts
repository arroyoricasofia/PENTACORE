import { Component, inject, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService, ConfirmationService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ProductDetailStore } from '../../store/product-detail.store';
import { FileDto, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { getImageUrl } from '../../../../core/services/get-image-url';

@Component({
  selector: 'app-product-images-page',
  standalone: true,
  imports: [CommonModule, ButtonModule, ToastModule, ConfirmDialogModule, TooltipModule],
  providers: [MessageService],
  templateUrl: './product-images-page.html',
  styleUrl: './product-images-page.scss',
})
export class ProductImagesPage {
  store = inject(ProductDetailStore);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  private cdr = inject(ChangeDetectorRef);
  protected authService = inject(AuthService);

  readonly getImageUrl = getImageUrl;
  readonly PermissionAction = PermissionAction;

  isUploading = false;

  onFileSelected(event: Event): void {
    const target = event.target as HTMLInputElement;
    const file = target.files?.[0];
    if (file) {
      this.isUploading = true;
      this.cdr.markForCheck();
      this.store.uploadImage(file).subscribe({
        next: () => {
          this.isUploading = false;
          this.messageService.add({
            severity: 'success',
            summary: 'Success',
            detail: 'Image uploaded successfully',
          });
          this.cdr.markForCheck();
        },
        error: err => {
          this.isUploading = false;
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err.error?.message || 'Failed to upload image',
          });
          this.cdr.markForCheck();
        },
      });
    }
    // Reset the input
    target.value = '';
  }

  onDeleteImage(image: FileDto): void {
    this.confirmationService.confirm({
      message: 'Are you sure you want to delete this image?',
      header: 'Confirm Deletion',
      icon: 'pi pi-exclamation-triangle',
      accept: () => {
        this.store.deleteImage(image.id).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Success',
              detail: 'Image deleted successfully',
            });
            this.cdr.markForCheck();
          },
          error: err => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err.error?.message || 'Failed to delete image',
            });
            this.cdr.markForCheck();
          },
        });
      },
    });
  }

  onSetDefault(image: FileDto): void {
    if (image.id === this.store.productInfo()?.thumbnailFileId) {
      return;
    }

    this.store.setDefaultImage(image.id).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Default image set successfully',
        });
        this.cdr.markForCheck();
      },
      error: err => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err.error?.message || 'Failed to set default image',
        });
        this.cdr.markForCheck();
      },
    });
  }
}
