import { Title } from '@angular/platform-browser';
import { Component, OnInit, Input, Output, EventEmitter, inject, ChangeDetectorRef } from '@angular/core';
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
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { RadioButtonModule } from 'primeng/radiobutton';
import { DatePickerModule } from 'primeng/datepicker';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ConfirmationService } from 'primeng/api';
import { MessageModule } from 'primeng/message';
import { ActivatedRoute, Router } from '@angular/router';
import { CouponApiService } from '../../../services/coupon-api';
import { ProductApiService } from '../../../../products/services/product-api';
import { CategoriesApiService } from '../../../../categories/services/categories-api';
import { CreateCouponRequest, UpdateValueCouponRequest, UpdatePercentageCouponRequest } from '@pentacore/validators';
import { CouponType, Coupon, Product, Category, Meta } from '@pentacore/models';
import { SkeletonModule } from 'primeng/skeleton';
import { forkJoin, finalize, timeout, Observable } from 'rxjs';

function dateRangeValidator(s: string, e: string) {
  return (g: AbstractControl): ValidationErrors | null => {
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
  applyToCategory: string | null;
  applyToProducts: string | null;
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
  validityMode: string;
  durationDays: number | null;
  validityStart: Date | null;
  validityEnd: Date | null;
  pointsRequired: number | null;
  redemptionPerUser: boolean;
  totalRedemptions: boolean;
  enableImmediately: boolean;
}

interface SelectOption {
  label: string;
  value: string;
}
@Component({
  selector: 'app-create-coupons-page',
  imports: [
    CommonModule,
    ReactiveFormsModule,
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
  ],
  providers: [ConfirmationService],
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

  linkedProducts: string[] = [
    'Oak Marine Laminated Plywood',
    'White Gray Marble Laminated Plywood',
  ];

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

  categoryOptions: SelectOption[] = [];

  productOptions: SelectOption[] = [];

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
  get validityMode(): string {
    return this.form.get('validityMode')?.value;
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
        applyToCategory: [null],
        applyToProducts: [null],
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
        validityMode: ['duration'],
        durationDays: [null],
        validityStart: [null],
        validityEnd: [null],
        pointsRequired: [null],
        redemptionPerUser: [false],
        totalRedemptions: [false],
        enableImmediately: [false],
      },
      {
        validators: [
          dateRangeValidator('eventStartDate', 'eventEndDate'),
          dateRangeValidator('validityStart', 'validityEnd'),
        ],
      }
    );
  }

  private loadInitialData(): void {
    console.log('[CreateCouponsPage] Starting loadInitialData...');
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
      console.log('[CreateCouponsPage] Adding coupon fetch for ID:', this.couponId);
      requests['coupon'] = this.couponApi.get(this.couponId);
    }

    forkJoin(requests)
      .pipe(
        timeout(10000),
        finalize(() => {
          console.log('[CreateCouponsPage] Loading finalized. Setting formLoading = false.');
          this.formLoading = false;
          this.cdr.detectChanges();
        })
      )
      .subscribe({
        next: (data) => {
          console.log('[CreateCouponsPage] Data received:', data);
          this.productOptions = (data.products?.products || []).map((p: Product) => ({
            label: p.name,
            value: p.name,
          }));
          this.categoryOptions = (data.categories || []).map((c: Category) => ({
            label: c.name,
            value: c.name,
          }));

          if (data.coupon) {
            this.patchForm(data.coupon);
          }
        },
        error: (err) => {
          console.error('[CreateCouponsPage] Error loading initial data:', err);
          this.apiError = err.name === 'TimeoutError' 
            ? 'The server took too long to respond. Please check your connection and try again.'
            : 'Failed to load form data. Please refresh the page.';
          this.cdr.detectChanges();
        },
      });
  }

  private patchForm(coupon: Coupon): void {
    const isPercentage = coupon.couponType === CouponType.PERCENTAGE;
    const discountVal = isPercentage
      ? parseFloat(coupon.percentageCoupon?.percentage || '0') * 100
      : parseFloat(coupon.valueCoupon?.value || '0');

    this.form.patchValue({
      couponCode: coupon.code,
      couponType: coupon.couponType.toLowerCase(),
      discountValue: discountVal,
      discountCap: coupon.maximumDiscount ? parseFloat(coupon.maximumDiscount) : null,
      minimumPurchaseValue: coupon.minimumPurchaseAmount
        ? parseFloat(coupon.minimumPurchaseAmount)
        : null,
      validityMode: 'dates',
      validityStart: new Date(coupon.validityStart),
      validityEnd: new Date(coupon.validityEnd),
    });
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

  removeProduct(product: string): void {
    this.linkedProducts = this.linkedProducts.filter(p => p !== product);
    this.form.markAsDirty();
  }

  onProductSelect(): void {
    const val = this.form.get('applyToProducts')?.value;
    if (val && !this.linkedProducts.includes(val)) {
      this.linkedProducts = [...this.linkedProducts, val];
      this.form.markAsDirty();
    }
    this.form.get('applyToProducts')?.reset();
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

    if (this.form.invalid) return;

    const raw = this.form.value as CouponPayload;
    const baseDto = {
      code: raw.couponCode || '',
      name: raw.couponCode || '',
      validityStart: raw.validityStart || raw.eventStartDate || new Date(),
      validityEnd: raw.validityEnd || raw.eventEndDate || new Date(),
      minimumPurchaseAmount: raw.minimumPurchaseValue || 0,
      maximumDiscount: raw.discountCap || null,
    };

    if (this.mode === 'edit' && this.couponId) {
      this.saveUpdate(raw, baseDto);
    } else {
      this.saveCreate(raw, baseDto);
    }
  }

  private saveCreate(raw: CouponPayload, baseDto: {
    code: string;
    name: string;
    validityStart: Date;
    validityEnd: Date;
    minimumPurchaseAmount: number;
    maximumDiscount: number | null;
  }): void {
    let dto: CreateCouponRequest;
    if (raw.couponType === 'percentage') {
      dto = {
        ...baseDto,
        couponType: CouponType.PERCENTAGE,
        percentage: (raw.discountValue || 0) / 100,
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
      error: (err) => this.handleSaveError(err, 'create'),
    });
  }

  private saveUpdate(raw: CouponPayload, baseDto: {
    code: string;
    name: string;
    validityStart: Date;
    validityEnd: Date;
    minimumPurchaseAmount: number;
    maximumDiscount: number | null;
  }): void {
    if (!this.couponId) return;

    if (raw.couponType === 'percentage') {
      const dto: UpdatePercentageCouponRequest = {
        ...baseDto,
        percentage: (raw.discountValue || 0) / 100,
      };
      this.couponApi.updatePercentageCoupon(this.couponId, dto).subscribe({
        next: () => this.handleSaveSuccess(),
        error: (err) => this.handleSaveError(err, 'update'),
      });
    } else {
      const dto: UpdateValueCouponRequest = {
        ...baseDto,
        value: raw.discountValue || 0,
      };
      this.couponApi.updateValueCoupon(this.couponId, dto).subscribe({
        next: () => this.handleSaveSuccess(),
        error: (err) => this.handleSaveError(err, 'update'),
      });
    }
  }

  private handleSaveSuccess(): void {
    if (this.isEmbedded) {
      this.saved.emit(this.form.getRawValue());
    } else {
      this.router.navigateByUrl(this.returnUrl);
    }
  }

  private handleSaveError(err: { error?: { message?: string }; message?: string }, action: string): void {
    console.error(`Error ${action}ing coupon`, err);
    this.apiError = err.error?.message || err.message || `Failed to ${action} coupon. Please try again.`;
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
