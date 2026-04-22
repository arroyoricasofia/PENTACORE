import { Component, EventEmitter, Input, Output, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { ToastModule } from 'primeng/toast';
import { MessageModule } from 'primeng/message';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { MessageService, ConfirmationService } from 'primeng/api';
import { GuestCustomersApiService } from '../../services/guest-customers-api';
import { GuestCustomerIndexResponse, SocialPlatform, User } from '@pentacore/models';

@Component({
  selector: 'app-create-customer',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    DialogModule,
    ButtonModule,
    InputTextModule,
    ToastModule,
    MessageModule,
    ConfirmDialogModule,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './create-customer.html',
  styleUrl: './create-customer.scss',
})
export class CreateCustomer {

  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() customerCreated = new EventEmitter<GuestCustomerIndexResponse>();

  private fb = inject(FormBuilder);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  private guestApi = inject(GuestCustomersApiService);

  form: FormGroup = this.fb.group({
    firstName: ['', [Validators.required, Validators.minLength(2)]],
    lastName: ['', [Validators.required, Validators.minLength(2)]],
    companyName: [''],
    emailAddress: ['', [Validators.email]],
    contactNo: ['', [Validators.pattern(/^[0-9]{10,11}$/)]],
    socialUrlInput: ['', [Validators.pattern(/^(https?:\/\/)?([\w-]+\.)+[\w]{2,}(\/.*)?$/)]],
  });
  
  errorMessage = signal<string | null>(null);

  addedSocials = signal<{ platform: SocialPlatform; url: string }[]>([]);

  get f() {
    return this.form.controls;
  }

  isInvalid(field: string): boolean {
    const control = this.form.get(field);
    return !!(control && control.invalid && control.touched);
  }

  getError(field: string): string {
    const control = this.form.get(field);
    if (!control || !control.errors || !control.touched) return '';

    if (control.errors['required']) return 'This field is required.';
    if (control.errors['email']) return 'Enter a valid email address.';
    if (control.errors['minlength'])
      return `Minimum ${control.errors['minlength'].requiredLength} characters required.`;
    if (control.errors['pattern']) {
      if (field === 'contactNo') return 'Enter a valid 10-11 digit phone number.';
      if (field === 'socialUrlInput') return 'Enter a valid URL (e.g. https://example.com).';
    }
    return 'Invalid value.';
  }

  addSocial() {
    const url = this.form.get('socialUrlInput')?.value;
    if (!url || this.isInvalid('socialUrlInput')) return;

    const platform = this.detectPlatform(url);
    this.addedSocials.update(prev => [...prev, { platform, url }]);
    this.form.get('socialUrlInput')?.reset();
  }

  removeSocial(index: number) {
    this.addedSocials.update(prev => prev.filter((_, i) => i !== index));
  }

  private detectPlatform(url: string): SocialPlatform {
    const lowerUrl = url.toLowerCase();
    if (lowerUrl.includes('facebook') || lowerUrl.includes('fb.com')) return SocialPlatform.FACEBOOK;
    if (lowerUrl.includes('instagram')) return SocialPlatform.INSTAGRAM;
    if (lowerUrl.includes('linkedin')) return SocialPlatform.LINKEDIN;
    if (lowerUrl.includes('twitter') || lowerUrl.includes('x.com')) return SocialPlatform.TWITTER;
    if (lowerUrl.includes('tiktok')) return SocialPlatform.TIKTOK;
    if (lowerUrl.includes('youtube') || lowerUrl.includes('youtu.be')) return SocialPlatform.YOUTUBE;
    if (lowerUrl.includes('shopee')) return SocialPlatform.SHOPEE;
    if (lowerUrl.includes('lazada')) return SocialPlatform.LAZADA;
    if (lowerUrl.includes('whatsapp')) return SocialPlatform.WHATSAPP;
    if (lowerUrl.includes('telegram')) return SocialPlatform.TELEGRAM;
    if (lowerUrl.includes('viber')) return SocialPlatform.VIBER;
    return SocialPlatform.WEBSITE;
  }

  getSocialIcon(platform: SocialPlatform): string {
    switch (platform) {
      case SocialPlatform.FACEBOOK: return 'pi-facebook';
      case SocialPlatform.INSTAGRAM: return 'pi-instagram';
      case SocialPlatform.LINKEDIN: return 'pi-linkedin';
      case SocialPlatform.TWITTER: return 'pi-twitter';
      case SocialPlatform.TIKTOK: return 'pi-tiktok';
      case SocialPlatform.YOUTUBE: return 'pi-youtube';
      case SocialPlatform.WHATSAPP: return 'pi-whatsapp';
      case SocialPlatform.TELEGRAM: return 'pi-telegram';
      case SocialPlatform.WEBSITE: return 'pi-globe';
      default: return 'pi-link';
    }
  }

  cancel() {
    this.confirmationService.confirm({
      message: 'Are you sure you want to cancel? All entered information will be lost.',
      header: 'Discard Changes?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, discard',
      rejectLabel: 'Keep editing',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.resetForm();
        this.visible = false;
        this.visibleChange.emit(false);
      },
    });
  }

  createCustomer() {
    this.errorMessage.set(null);
    this.form.markAllAsTouched();
    if (this.form.invalid) return;

    const val = this.form.value;
    
    // Explicitly handle empty strings to avoid Zod email validation errors
    const email = val.emailAddress && val.emailAddress.trim() !== '' ? val.emailAddress : undefined;

    this.guestApi.create({
      firstName: val.firstName,
      lastName: val.lastName,
      email: email,
      contactNo: val.contactNo || undefined,
      companyName: val.companyName || undefined,
      socials: this.addedSocials(),
    }).subscribe({
      next: (user: User) => {
        // response is already unwrapped by apiResponseInterceptor
        
        this.visible = false;
        this.visibleChange.emit(false);
        this.messageService.add({
          severity: 'success',
          summary: 'Customer Created',
          detail: `${user.firstName || ''} ${user.lastName || ''} has been created successfully.`,
          life: 4000,
        });
        
        this.customerCreated.emit({
          id: user.id,
          firstName: user.firstName || '',
          lastName: user.lastName || '',
          email: user.email,
          contactNo: user.contactNo
        });
        
        this.resetForm();
      },
      error: (err) => {
        console.error('Failed to create guest customer. Full error object:', err);
        console.error('Error status:', err.status);
        console.error('Error message:', err.message);
        console.error('Error body:', err.error);
        
        const errorMessage = err.error?.message || err.message || 'Failed to create customer.';
        this.errorMessage.set(errorMessage);
        
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: errorMessage,
          life: 6000,
        });
      }
    });
  }

  resetForm() {
    this.form.reset();
    this.addedSocials.set([]);
  }
}
