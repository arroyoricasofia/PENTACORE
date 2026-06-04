import { Title } from '@angular/platform-browser';
import {
  Component,
  OnInit,
  Input,
  Output,
  EventEmitter,
  inject,
  ChangeDetectorRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  ReactiveFormsModule,
  FormsModule,
  FormBuilder,
  FormGroup,
  Validators,
  AbstractControl,
  ValidationErrors,
} from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { RadioButtonModule } from 'primeng/radiobutton';
import { DatePickerModule } from 'primeng/datepicker';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService, MessageService } from 'primeng/api';
import { MessageModule } from 'primeng/message';
import { ActivatedRoute, Router } from '@angular/router';
import { CouponApiService } from '../../../services/coupon-api';
import { ProductApiService } from '../../../../products/services/product-api';
import { CategoriesApiService } from '../../../../categories/services/categories-api';
import {
  CreateCouponRequest,
  UpdateValueCouponRequest,
  UpdatePercentageCouponRequest,
} from '@pentacore/validators';
import { CouponType, Coupon, Product, Category, Meta } from '@pentacore/models';
import { SkeletonModule } from 'primeng/skeleton';
import { MultiSelectModule } from 'primeng/multiselect';
import { TooltipModule } from 'primeng/tooltip';

import { forkJoin, finalize, timeout, Observable } from 'rxjs';

function dateRangeValidator(s: string, e: string) {
  return (g: AbstractControl): ValidationErrors | null => {
    const neverExpires = g.get('neverExpires')?.value;
    if (neverExpires) return null;
    const start = g.get(s)?.value;
    const end = g.get(e)?.value;
    if (start && end && new Date(end) < new Date(start)) return { dateRangeInvalid: true };
    return null;
  };
}

export interface CouponPayload {
  couponCode: string;
  couponType: string | null;
  discountValue: number | null;
  discountCap: number | null;
  minimumPurchaseValue: number | null;
  applicabilityType: string;
  applyToProducts: number | null;
  productIds: number[];
  applyToAllProducts: boolean;
  eligibilityType: string;
  eventName: string;
  eventStartDate: Date | null;
  eventEndDate: Date | null;
  eligibilityCondition: string | null;
  daysAfterCreation: number | null;
  oneTimeUseNew: boolean;
  tenureYears: number | null;
  tenureMonths: number | null;
  oneTimeUseTenure: boolean;
  ageTrigger: string;
  minimumAge: number | null;
  oneTimeUseAge: boolean;
  validityStart: Date | null;
  validityEnd: Date | null;
  pointsRequired: number | null;
  redemptionPerUser: boolean;
  totalRedemptions: boolean;
  totalRedemptionsLimit: number | null;
  enableImmediately: boolean;
  neverExpires: boolean;
  isPrivate: boolean;
}

interface SelectOption {
  label: string;
  value: string | number;
}
@Component({
  selector: 'app-create-coupons-page',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    FormsModule,
    ButtonModule,
    InputTextModule,
    InputNumberModule,
    SelectModule,
    CheckboxModule,
    RadioButtonModule,
    DatePickerModule,
    ConfirmDialogModule,
    MessageModule,
    SkeletonModule,
    MultiSelectModule,
    TooltipModule,
  ],
  providers: [],
  templateUrl: './create-coupons-page.html',
  styleUrl: './create-coupons-page.scss',
})
export class CreateCouponsPage implements OnInit {
  private titleService = inject(Title);

  @Input() mode: 'create' | 'edit' = 'create';
  @Input() isEmbedded = false;
  @Output() cancelled = new EventEmitter<void>();
  @Output() saved = new EventEmitter<CouponPayload>();

  private fb = inject(FormBuilder);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  form!: FormGroup;
  formSubmitted = false;
  returnUrl = '/promotions/coupons';
  apiError: string | null = null;
  formLoading = false;
  couponId: string | null = null;

  private productApi = inject(ProductApiService);
  private categoryApi = inject(CategoriesApiService);
  private cdr = inject(ChangeDetectorRef);

  selectedProductIds: number[] = [];
  linkedProducts: string[] = [];
  linkedCategories: string[] = [];
  selectedCategoryIds: number[] = [];
  shortcutDurationDays: number | null = null;
  useDurationShortcut = false;

  eventOptions = [
    {
      label: 'Summer Marine Sale 2025',
      value: 'summer_marine',
      startDate: new Date('2025-01-10'),
      endDate: new Date('2025-01-25'),
    },
    {
      label: 'New Year Sale',
      value: 'new_year',
      startDate: new Date('2025-01-01'),
      endDate: new Date('2025-01-31'),
    },
    {
      label: 'Christmas Sale',
      value: 'christmas',
      startDate: new Date('2025-12-01'),
      endDate: new Date('2025-12-25'),
    },
  ];

  couponTypes = [
    { label: 'Percentage Discount', value: 'percentage' },
    { label: 'Fixed Amount Discount', value: 'value' },
  ];

  productOptions: SelectOption[] = [];
  categoryOptions: SelectOption[] = [];

  eligibilityTypes = [
    { label: 'Event-based', value: 'event' },
    { label: 'New User', value: 'new_user' },
    { label: 'User Tenure', value: 'tenure' },
    { label: 'Age-based', value: 'age' },
  ];

  eligibilityConditions = [
    { label: 'Within 7 days', value: '7' },
    { label: 'Within 30 days', value: '30' },
    { label: 'Within 90 days', value: '90' },
  ];

  get eligibilityType(): string {
    return this.form.get('eligibilityType')?.value;
  }
  ngOnInit(): void {
    this.couponId = this.route.snapshot.paramMap.get('coupon-id');
    if (this.couponId) {
      this.mode = 'edit';
    }

    this.returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') ?? '/promotions/coupons';

    if (!this.isEmbedded) {
      this.titleService.setTitle(`${this.mode === 'edit' ? 'Edit' : 'Create'} Coupon | Pentacore`);
    }

    this.initForm();
    this.loadInitialData();
  }

  private initForm(): void {
    this.form = this.fb.group(
      {
        couponCode: ['', Validators.required],
        couponType: [null, Validators.required],
        discountValue: [null, [Validators.required, Validators.min(0.01)]],
        discountCap: [null],
        minimumPurchaseValue: [null],
        applicabilityType: ['all'],
        applyToProducts: [null],
        applyToCategories: [null],
        productIds: [[]],
        categoryIds: [[]],
        applyToAllProducts: [false],
        eligibilityType: ['event'],
        eventName: [''],
        eventStartDate: [null],
        eventEndDate: [null],
        eligibilityCondition: [null],
        daysAfterCreation: [null],
        oneTimeUseNew: [false],
        tenureYears: [null],
        tenureMonths: [null],
        oneTimeUseTenure: [false],
        ageTrigger: ['birthday'],
        minimumAge: [null],
        oneTimeUseAge: [false],
        neverExpires: [false],
        validityStart: [null],
        validityEnd: [null],
        pointsRequired: [null],
        redemptionPerUser: [false],
        totalRedemptions: [false],
        totalRedemptionsLimit: [null],
        enableImmediately: [true],
        isPrivate: [false],
      },
      {
        validators: [
          dateRangeValidator('eventStartDate', 'eventEndDate'),
          dateRangeValidator('validityStart', 'validityEnd'),
        ],
      }
    );

    this.form.get('applicabilityType')?.valueChanges.subscribe(type => {
      this.onApplicabilityTypeChange(type);
    });

    this.form.get('totalRedemptions')?.valueChanges.subscribe(allowed => {
      this.onTotalRedemptionsChange(allowed);
    });

    this.form.get('couponType')?.valueChanges.subscribe(type => {
      this.onCouponTypeChange(type);
    });

    this.form.get('neverExpires')?.valueChanges.subscribe(neverExpires => {
      this.onNeverExpiresChange(neverExpires);
    });

    this.form.get('validityStart')?.valueChanges.subscribe(() => {
      if (this.useDurationShortcut) {
        this.updateValidityEndFromShortcut();
      }
    });

    // Initialize with current values
    this.onCouponTypeChange(this.form.get('couponType')?.value);
  }

  private onCouponTypeChange(type: string): void {
    const capCtrl = this.form.get('discountCap');
    if (type === 'percentage') {
      capCtrl?.setValidators([Validators.required, Validators.min(0.01)]);
    } else {
      capCtrl?.clearValidators();
      capCtrl?.setValue(null);
    }
    capCtrl?.updateValueAndValidity();
  }

  private onNeverExpiresChange(neverExpires: boolean): void {
    const startCtrl = this.form.get('validityStart');
    const endCtrl = this.form.get('validityEnd');
    if (neverExpires) {
      startCtrl?.clearValidators();
      endCtrl?.clearValidators();
      startCtrl?.setValue(null, { emitEvent: false });
      endCtrl?.setValue(null, { emitEvent: false });
      this.useDurationShortcut = false;
    }
    startCtrl?.updateValueAndValidity();
    endCtrl?.updateValueAndValidity();
  }

  private onTotalRedemptionsChange(allowed: boolean): void {
    const limitCtrl = this.form.get('totalRedemptionsLimit');
    if (allowed) {
      limitCtrl?.setValidators([Validators.required, Validators.min(1)]);
    } else {
      limitCtrl?.clearValidators();
      limitCtrl?.setValue(null);
    }
    limitCtrl?.updateValueAndValidity();
  }

  private onApplicabilityTypeChange(type: string): void {
    const productCtrl = this.form.get('applyToProducts');
    const productIdsCtrl = this.form.get('productIds');
    const categoryIdsCtrl = this.form.get('categoryIds');

    // Clear all validators first
    productCtrl?.clearValidators();
    productIdsCtrl?.clearValidators();
    categoryIdsCtrl?.clearValidators();

    if (type === 'products') {
      productIdsCtrl?.setValidators([
        Validators.required,
        control => (control.value?.length > 0 ? null : { required: true }),
      ]);
    } else if (type === 'categories') {
      categoryIdsCtrl?.setValidators([
        Validators.required,
        control => (control.value?.length > 0 ? null : { required: true }),
      ]);
    }

    productCtrl?.updateValueAndValidity();
    productIdsCtrl?.updateValueAndValidity();
    categoryIdsCtrl?.updateValueAndValidity();
  }

  private loadInitialData(): void {
    this.formLoading = true;
    this.apiError = null;

    const requests: {
      products: Observable<{ products: Product[]; meta: Meta }>;
      categories: Observable<Category[]>;
      coupon?: Observable<Coupon>;
    } = {
      products: this.productApi.getAll({ page_size: 100, status: undefined }),
      categories: this.categoryApi.getAll(),
    };

    if (this.couponId && this.mode === 'edit') {
      requests['coupon'] = this.couponApi.get(this.couponId);
    }

    forkJoin(requests)
      .pipe(
        timeout(10000),
        finalize(() => {
          this.formLoading = false;
          this.cdr.markForCheck();
        })
      )
      .subscribe({
        next: data => {
          this.productOptions = data.products.products.map(p => ({
            label: p.name,
            value: p.id,
          }));

          this.categoryOptions = data.categories.map(c => ({
            label: c.name,
            value: c.id,
          }));

          if (data.coupon) {
            this.patchForm(data.coupon);
          }
        },
        error: err => {
          console.error('[CreateCouponsPage] Error loading initial data:', err);
          this.apiError =
            err.name === 'TimeoutError'
              ? 'The server took too long to respond. Please check your connection and try again.'
              : 'Failed to load form data. Please refresh the page.';
          this.cdr.markForCheck();
        },
      });
  }

  private patchForm(coupon: Coupon): void {
    const isPercentage = coupon.couponType === CouponType.PERCENTAGE;
    const discountVal = isPercentage
      ? parseFloat(coupon.percentageCoupon?.percentage || '0')
      : parseFloat(coupon.valueCoupon?.value || '0');

    let applicabilityType = 'all';
    if (coupon.products && coupon.products.length > 0) {
      applicabilityType = 'products';
    } else if (coupon.categories && coupon.categories.length > 0) {
      applicabilityType = 'categories';
    }

    const neverExpires = !coupon.validityStart && !coupon.validityEnd;

    this.form.patchValue({
      couponCode: coupon.code,
      couponType: coupon.couponType.toLowerCase(),
      discountValue: discountVal,
      discountCap: coupon.maximumDiscount ? parseFloat(coupon.maximumDiscount) : null,
      minimumPurchaseValue: coupon.minimumPurchaseAmount
        ? parseFloat(coupon.minimumPurchaseAmount)
        : null,
      neverExpires: neverExpires,
      validityStart: coupon.validityStart ? new Date(coupon.validityStart) : null,
      validityEnd: coupon.validityEnd ? new Date(coupon.validityEnd) : null,
      redemptionPerUser: coupon.redemptionPerUser,
      totalRedemptions: coupon.totalRedemptionsAllowed,
      totalRedemptionsLimit: coupon.totalRedemptionsLimit,
      applicabilityType: applicabilityType,
      productIds: coupon.products?.map(p => p.id) || [],
      categoryIds: coupon.categories?.map(c => c.id) || [],
      isPrivate: coupon.isPrivate ?? false,
    });

    if (neverExpires) {
      this.onNeverExpiresChange(true);
    }

    if (coupon.products && coupon.products.length > 0) {
      this.selectedProductIds = coupon.products.map(p => p.id);
      this.linkedProducts = coupon.products.map(p => p.name);
    }

    if (coupon.categories && coupon.categories.length > 0) {
      this.selectedCategoryIds = coupon.categories.map(c => c.id);
      this.linkedCategories = coupon.categories.map(c => c.name);
    }
  }

  isInvalid(field: string): boolean {
    const c = this.form.get(field);
    return !!(c && c.invalid && this.formSubmitted);
  }

  getError(field: string): string {
    const c = this.form.get(field);
    if (!c || !c.errors || !this.formSubmitted) return '';
    if (c.errors['required']) return 'This field is required.';
    if (c.errors['min']) return 'Must be greater than 0.';
    return '';
  }

  isGroupInvalid(key: string): boolean {
    return !!(this.form.errors?.[key] && this.formSubmitted);
  }

  removeProduct(productName: string): void {
    const index = this.linkedProducts.indexOf(productName);
    if (index !== -1) {
      this.linkedProducts.splice(index, 1);
      this.selectedProductIds.splice(index, 1);
      this.form.get('productIds')?.setValue([...this.selectedProductIds]);
      this.form.get('productIds')?.markAsDirty();
    }
  }

  onProductSelect(): void {
    const selectedId = this.form.get('applyToProducts')?.value;
    if (selectedId && !this.selectedProductIds.includes(selectedId)) {
      const product = this.productOptions.find(o => o.value === selectedId);
      if (product) {
        this.selectedProductIds.push(selectedId);
        this.linkedProducts.push(product.label);
        this.form.get('productIds')?.setValue([...this.selectedProductIds]);
        this.form.get('productIds')?.markAsDirty();
      }
    }
    this.form.get('applyToProducts')?.setValue(null);
  }

  removeCategory(categoryName: string): void {
    const index = this.linkedCategories.indexOf(categoryName);
    if (index !== -1) {
      this.linkedCategories.splice(index, 1);
      this.selectedCategoryIds.splice(index, 1);
      this.form.get('categoryIds')?.setValue([...this.selectedCategoryIds]);
      this.form.get('categoryIds')?.markAsDirty();
    }
  }

  onCategorySelect(): void {
    const selectedId = this.form.get('applyToCategories')?.value;
    if (selectedId && !this.selectedCategoryIds.includes(selectedId)) {
      const category = this.categoryOptions.find(o => o.value === selectedId);
      if (category) {
        this.selectedCategoryIds.push(selectedId);
        this.linkedCategories.push(category.label);
        this.form.get('categoryIds')?.setValue([...this.selectedCategoryIds]);
        this.form.get('categoryIds')?.markAsDirty();
      }
    }
    this.form.get('applyToCategories')?.setValue(null);
  }

  onDurationShortcutToggle(): void {
    if (this.useDurationShortcut) {
      if (!this.shortcutDurationDays) {
        this.shortcutDurationDays = 7; // Default 7 days
      }
      this.updateValidityEndFromShortcut();
    }
  }

  updateValidityEndFromShortcut(): void {
    const days = this.shortcutDurationDays;
    if (!days || days < 1) return;

    const startValue = this.form.get('validityStart')?.value;
    const start = startValue ? new Date(startValue) : new Date();

    // If start date was empty, set it to today
    if (!startValue) {
      this.form.get('validityStart')?.setValue(start, { emitEvent: false });
    }

    const end = new Date(start);
    end.setDate(end.getDate() + days);

    this.form.get('validityEnd')?.setValue(end);
    this.form.get('validityEnd')?.markAsDirty();
  }

  onEventSelect(): void {
    const selectedValue = this.form.get('eventName')?.value;
    const event = this.eventOptions.find(e => e.value === selectedValue);
    if (event) {
      this.form.patchValue({
        eventStartDate: event.startDate,
        eventEndDate: event.endDate,
      });
    }
  }

  private couponApi = inject(CouponApiService);

  onSave(): void {
    this.formSubmitted = true;
    this.apiError = null;

    if (this.form.invalid) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please complete the required coupon details before saving.',
      });
      return;
    }

    const raw = this.form.getRawValue();

    const baseDto = {
      code: raw.couponCode || '',
      name: raw.couponCode || '',
      validityStart: raw.neverExpires ? null : raw.validityStart || raw.eventStartDate || null,
      validityEnd: raw.neverExpires ? null : raw.validityEnd || raw.eventEndDate || null,
      minimumPurchaseAmount: raw.minimumPurchaseValue || 0,
      maximumDiscount: raw.discountCap || null,
      status: (raw.enableImmediately ? 'ACTIVE' : 'INACTIVE') as 'ACTIVE' | 'INACTIVE',
      redemptionPerUser: raw.redemptionPerUser || false,
      totalRedemptionsAllowed: raw.totalRedemptions || false,
      totalRedemptionsLimit: raw.totalRedemptions ? raw.totalRedemptionsLimit : null,
      productIds: raw.applicabilityType === 'products' ? this.selectedProductIds : null,
      categoryIds: raw.applicabilityType === 'categories' ? raw.categoryIds : null,
      isPrivate: raw.isPrivate || false,
    };

    this.confirmationService.confirm({
      header: this.mode === 'edit' ? 'Confirm Coupon Update' : 'Confirm Coupon Creation',
      message:
        this.mode === 'edit'
          ? 'Save the changes to this coupon now?'
          : 'Create this coupon with the current settings?',
      icon: 'pi pi-ticket',
      acceptLabel: this.mode === 'edit' ? 'Save Coupon' : 'Create Coupon',
      rejectLabel: 'Review Again',
      acceptButtonStyleClass: 'p-button-primary',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        if (this.mode === 'edit' && this.couponId) {
          this.saveUpdate(raw, baseDto);
        } else {
          this.saveCreate(raw, baseDto);
        }
      },
    });
  }

  private saveCreate(
    raw: CouponPayload,
    baseDto: {
      code: string;
      name: string;
      validityStart: Date;
      validityEnd: Date;
      minimumPurchaseAmount: number;
      maximumDiscount: number | null;
      status: 'ACTIVE' | 'INACTIVE';
      redemptionPerUser: boolean;
      totalRedemptionsAllowed: boolean;
      totalRedemptionsLimit: number | null;
      productIds: number[] | null;
      categoryIds: number[] | null;
    }
  ): void {
    let dto: CreateCouponRequest;
    if (raw.couponType === 'percentage') {
      dto = {
        ...baseDto,
        couponType: CouponType.PERCENTAGE,
        percentage: raw.discountValue || 0,
      } as CreateCouponRequest;
    } else {
      dto = {
        ...baseDto,
        couponType: CouponType.VALUE,
        value: raw.discountValue || 0,
      } as CreateCouponRequest;
    }

    this.couponApi.create(dto).subscribe({
      next: () => this.handleSaveSuccess(),
      error: err => this.handleSaveError(err, 'create'),
    });
  }

  private saveUpdate(
    raw: CouponPayload,
    baseDto: {
      code: string;
      name: string;
      validityStart: Date;
      validityEnd: Date;
      minimumPurchaseAmount: number;
      maximumDiscount: number | null;
      status: 'ACTIVE' | 'INACTIVE';
      redemptionPerUser: boolean;
      totalRedemptionsAllowed: boolean;
      totalRedemptionsLimit: number | null;
      productIds: number[] | null;
      categoryIds: number[] | null;
    }
  ): void {
    if (!this.couponId) return;

    if (raw.couponType === 'percentage') {
      const dto: UpdatePercentageCouponRequest = {
        ...baseDto,
        percentage: raw.discountValue || 0,
      };
      this.couponApi.updatePercentageCoupon(this.couponId, dto).subscribe({
        next: () => this.handleSaveSuccess(),
        error: err => this.handleSaveError(err, 'update'),
      });
    } else {
      const dto: UpdateValueCouponRequest = {
        ...baseDto,
        value: raw.discountValue || 0,
      };
      this.couponApi.updateValueCoupon(this.couponId, dto).subscribe({
        next: () => this.handleSaveSuccess(),
        error: err => this.handleSaveError(err, 'update'),
      });
    }
  }

  private handleSaveSuccess(): void {
    this.messageService.add({
      severity: 'success',
      summary: this.mode === 'edit' ? 'Coupon Updated' : 'Coupon Created',
      detail:
        this.mode === 'edit'
          ? 'The coupon has been updated successfully.'
          : 'The coupon has been created successfully.',
    });

    if (this.isEmbedded) {
      this.saved.emit(this.form.getRawValue());
    } else {
      this.router.navigateByUrl(this.returnUrl);
    }
  }

  private handleSaveError(
    err: { error?: { message?: string }; message?: string },
    action: string
  ): void {
    console.error(`Error ${action}ing coupon`, err);
    this.apiError =
      err.error?.message || err.message || `Failed to ${action} coupon. Please try again.`;
    this.messageService.add({
      severity: 'error',
      summary: action === 'update' ? 'Coupon Update Failed' : 'Coupon Creation Failed',
      detail: this.apiError,
    });
  }

  onCancel(): void {
    if (this.form.dirty) {
      this.confirmationService.confirm({
        message: 'You have unsaved changes. Are you sure you want to cancel?',
        header: 'Discard Changes',
        icon: 'pi pi-exclamation-triangle',
        acceptLabel: 'Yes, discard',
        rejectLabel: 'Keep editing',
        acceptButtonStyleClass: 'p-button-danger',
        rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
        accept: () => {
          if (this.isEmbedded) {
            this.cancelled.emit();
          } else {
            this.router.navigateByUrl(this.returnUrl);
          }
        },
      });
    } else {
      if (this.isEmbedded) {
        this.cancelled.emit();
      } else {
        this.router.navigateByUrl(this.returnUrl);
      }
    }
  }

  goBack(): void {
    this.onCancel();
  }
}
