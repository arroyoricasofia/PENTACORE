import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ReactiveFormsModule,
  FormBuilder,
  FormGroup,
  Validators,
  AbstractControl,
  ValidationErrors,
} from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { DatePickerModule } from 'primeng/datepicker';
import { CheckboxModule } from 'primeng/checkbox';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService, MessageService } from 'primeng/api';
import { LinkCouponsModal, Coupon as LocalCoupon } from '../link-coupons-modal/link-coupons-modal';
import {
  CreateCouponsPage,
  CouponPayload,
} from '../../coupons/create-coupons-page/create-coupons-page';
import { DrawerModule } from 'primeng/drawer';

export interface BannerFile {
  file: File;
  name: string;
  dimensions: string;
  size: string;
}

function dateRangeValidator(startKey: string, endKey: string) {
  return (group: AbstractControl): ValidationErrors | null => {
    const start = group.get(startKey)?.value;
    const end = group.get(endKey)?.value;
    if (start && end && new Date(end) < new Date(start)) {
      return { dateRangeInvalid: true };
    }
    return null;
  };
}

import { CreateEventRequest } from '@pentacore/validators';
import { EventsApiService } from '../../../services/events-api';
import { PromotionStatus, Coupon } from '@pentacore/models';
import { ActivatedRoute, Router } from '@angular/router';
import {BrandThemeService} from '../../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-create-event-page',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    InputTextModule,
    DatePickerModule,
    CheckboxModule,
    ConfirmDialogModule,
    LinkCouponsModal,
    DrawerModule,
    CreateCouponsPage,
  ],
  providers: [],
  templateUrl: './create-event-page.html',
  styleUrl: './create-event-page.scss',
})
export class CreateEventPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private eventApi = inject(EventsApiService);
  private fb = inject(FormBuilder);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  form!: FormGroup;
  formSubmitted = false;
  mode: 'create' | 'edit' = 'create';
  eventId: string | null = null;

  // ─── Banner state ──────────────────────────────────────────────────────────
  activeBannerTab: 'desktop' | 'mobile' = 'desktop';
  desktopBanners: BannerFile[] = [];
  mobileBanners: BannerFile[] = [];
  isDragOver = false;

  get activeBanners(): BannerFile[] {
    return this.activeBannerTab === 'desktop' ? this.desktopBanners : this.mobileBanners;
  }

  get activeHint(): string {
    return this.activeBannerTab === 'desktop'
      ? '• Desktop banner: 1920×600px'
      : '• Mobile banner: 750×400px';
  }

  get emptyLabel(): string {
    return this.activeBannerTab === 'desktop' ? 'No desktop banners yet' : 'No mobile banners yet';
  }

  // ─── Coupons ───────────────────────────────────────────────────────────────
  linkedCoupons: { code: string; discountValue: string; couponType: string; expiry: string }[] = [];
  showLinkCouponsDialog = false;
  showCreateCouponDrawer = false;

  get linkedCouponCodes(): string[] {
    return this.linkedCoupons.map(c => c.code);
  }

  ngOnInit(): void {
    this.titleService.setTitle(`Create Event | ${this.brandThemeService.companyName()}`);
    this.mode = (this.route.snapshot.queryParamMap.get('mode') as 'create' | 'edit') ?? 'create';
    this.eventId = this.route.snapshot.queryParamMap.get('id');
    this.form = this.fb.group(
      {
        eventName: ['', [Validators.required, Validators.minLength(3)]],
        promotionStartDate: [null, Validators.required],
        promotionEndDate: [null, Validators.required],
        actualStartDate: [null, Validators.required],
        actualEndDate: [null, Validators.required],
        enableImmediately: [false],
      },
      {
        validators: [
          dateRangeValidator('promotionStartDate', 'promotionEndDate'),
          dateRangeValidator('actualStartDate', 'actualEndDate'),
        ],
      }
    );

    if (this.mode === 'edit' && this.eventId) {
      this.loadEventData(this.eventId);
    }
  }

  private loadEventData(id: string): void {
    this.eventApi.get(id).subscribe({
      next: event => {
        this.form.patchValue({
          eventName: event.name,
          promotionStartDate: new Date(event.promotionStart),
          promotionEndDate: new Date(event.promotionEnd),
          actualStartDate: new Date(event.eventStart),
          actualEndDate: new Date(event.eventEnd),
          enableImmediately: event.status === PromotionStatus.ACTIVE,
        });

        if (event.coupons) {
          this.linkedCoupons = event.coupons.map((c: Coupon) => ({
            code: c.code,
            discountValue: c.percentageCoupon
              ? c.percentageCoupon.percentage + '%'
              : '₱' + (c.valueCoupon?.value || '0'),
            couponType: c.couponType,
            expiry: c.validityEnd ?? 'No expiry',
          }));
        }
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Load Failed',
          detail: 'Failed to load the event details. Please try again.',
        });
      },
    });
  }

  // ─── Validation ────────────────────────────────────────────────────────────
  isInvalid(field: string): boolean {
    const control = this.form.get(field);
    return !!(control && control.invalid && this.formSubmitted);
  }

  getError(field: string): string {
    const control = this.form.get(field);
    if (!control || !control.errors || !this.formSubmitted) return '';
    if (control.errors['required']) return 'This field is required.';
    if (control.errors['minlength'])
      return `Minimum ${control.errors['minlength'].requiredLength} characters.`;
    return '';
  }

  isGroupInvalid(error: string): boolean {
    return !!(this.form.errors?.[error] && this.formSubmitted);
  }

  // ─── Banner Upload ─────────────────────────────────────────────────────────
  dragIndex: number | null = null;

  triggerBannerInput(): void {
    document.getElementById('bannerInput')?.click();
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = true;
  }

  onDragStart(index: number): void {
    this.dragIndex = index;
  }

  onBannerSelected(event: Event): void {
    const files = (event.target as HTMLInputElement).files;
    if (files) Array.from(files).forEach(f => this.loadBanner(f));
    (event.target as HTMLInputElement).value = '';
  }

  onDropCard(targetIndex: number): void {
    if (this.dragIndex === null || this.dragIndex === targetIndex) return;

    const list = this.activeBannerTab === 'desktop' ? this.desktopBanners : this.mobileBanners;
    const reordered = [...list];
    const [moved] = reordered.splice(this.dragIndex, 1);
    reordered.splice(targetIndex, 0, moved);

    if (this.activeBannerTab === 'desktop') {
      this.desktopBanners = reordered;
    } else {
      this.mobileBanners = reordered;
    }

    this.dragIndex = null;
  }

  onDragOverCard(event: DragEvent): void {
    event.preventDefault();
  }

  onDragLeave(): void {
    this.isDragOver = false;
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = false;
    const files = event.dataTransfer?.files;
    if (files) Array.from(files).forEach(f => this.loadBanner(f));
  }

  private loadBanner(file: File): void {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const banner: BannerFile = {
        file,
        name: file.name,
        dimensions: `${img.width}×${img.height}px`,
        size: this.formatSize(file.size),
      };
      URL.revokeObjectURL(url);
      if (this.activeBannerTab === 'desktop') {
        this.desktopBanners = [...this.desktopBanners, banner];
      } else {
        this.mobileBanners = [...this.mobileBanners, banner];
      }
      this.form.markAsDirty();
    };
    img.src = url;
  }

  private formatSize(bytes: number): string {
    if (bytes < 1024) return `${bytes}b`;
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)}kb`;
    return `${(bytes / (1024 * 1024)).toFixed(1)}mb`;
  }

  removeBanner(index: number): void {
    if (this.activeBannerTab === 'desktop') {
      this.desktopBanners = this.desktopBanners.filter((_, i) => i !== index);
    } else {
      this.mobileBanners = this.mobileBanners.filter((_, i) => i !== index);
    }
    this.form.markAsDirty();
  }

  // ─── Coupons ───────────────────────────────────────────────────────────────
  onCouponsLinked(selected: LocalCoupon[]): void {
    const incoming = selected.map(c => ({
      code: c.code,
      discountValue: c.value,
      couponType: c.type,
      expiry: c.expiry,
    }));
    const existingCodes = this.linkedCoupons.map(c => c.code);
    const newOnes = incoming.filter(c => !existingCodes.includes(c.code));
    this.linkedCoupons = [...this.linkedCoupons, ...newOnes];
    this.form.markAsDirty();
  }

  onCreateCoupon(): void {
    this.showCreateCouponDrawer = true;
  }

  onCouponCreated(raw: CouponPayload): void {
    const isPercentage = raw.couponType === 'percentage';
    const discountStr = isPercentage ? raw.discountValue + '%' : '₱' + (raw.discountValue || 0);

    this.linkedCoupons = [
      ...this.linkedCoupons,
      {
        code: raw.couponCode,
        discountValue: discountStr,
        couponType:
          raw.couponType === 'percentage' ? 'Percentage Discount' : 'Fixed Amount Discount',
        expiry: raw.validityEnd ? new Date(raw.validityEnd).toLocaleDateString() : 'None',
      },
    ];
    this.showCreateCouponDrawer = false;
    this.form.markAsDirty();
  }

  removeCoupon(code: string): void {
    this.linkedCoupons = this.linkedCoupons.filter(c => c.code !== code);
    this.form.markAsDirty();
  }

  // ─── Submit / Cancel ───────────────────────────────────────────────────────
  onSave(): void {
    this.formSubmitted = true;
    if (this.form.invalid) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please complete the required event details before saving.',
      });
      return;
    }

    const raw = this.form.value;
    const dto: CreateEventRequest = {
      name: raw.eventName,
      promotionStart: raw.promotionStartDate,
      promotionEnd: raw.promotionEndDate,
      eventStart: raw.actualStartDate,
      eventEnd: raw.actualEndDate,
      status: raw.enableImmediately ? PromotionStatus.ACTIVE : PromotionStatus.INACTIVE,
      couponIds: this.linkedCoupons.map(c => c.code),
    };

    this.confirmationService.confirm({
      header: this.mode === 'edit' ? 'Confirm Event Update' : 'Confirm Event Creation',
      message:
        this.mode === 'edit'
          ? 'Save the changes to this promotional event?'
          : 'Create this promotional event now?',
      icon: 'pi pi-calendar-plus',
      acceptLabel: this.mode === 'edit' ? 'Save Event' : 'Create Event',
      rejectLabel: 'Review Again',
      acceptButtonStyleClass: 'p-button-primary',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => this.submitEvent(dto),
    });
  }

  handleCancel(): void {
    this.confirmationService?.confirm({
      message: 'You have unsaved changes. Are you sure you want to cancel?',
      header: 'Discard Changes',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, discard',
      rejectLabel: 'Keep editing',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.resetForm();
        if (this.mode === 'edit' && this.eventId) {
          this.router?.navigate(['/promotions/events', this.eventId]);
        } else {
          this.router?.navigate(['/promotions/events']);
        }
      },
    });
  }

  private resetForm(): void {
    this.formSubmitted = false;
    this.desktopBanners = [];
    this.mobileBanners = [];
    this.linkedCoupons = [];
    this.form.reset({ enableImmediately: false });
  }

  private submitEvent(dto: CreateEventRequest): void {
    const request$ =
      this.mode === 'edit' && this.eventId
        ? this.eventApi.update(this.eventId, dto)
        : this.eventApi.create(dto);

    request$.subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: this.mode === 'edit' ? 'Event Updated' : 'Event Created',
          detail:
            this.mode === 'edit'
              ? 'The event has been updated successfully.'
              : 'The event has been created successfully.',
        });
        this.router?.navigate(['/promotions/events']);
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: this.mode === 'edit' ? 'Event Update Failed' : 'Event Creation Failed',
          detail: 'The event could not be saved. Please try again.',
        });
      },
    });
  }
}
