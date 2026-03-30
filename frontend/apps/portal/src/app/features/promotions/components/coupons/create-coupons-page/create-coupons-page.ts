import { Title } from '@angular/platform-browser';
import { Component, OnInit, Input, Output, EventEmitter, inject } from '@angular/core';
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
import { ActivatedRoute, Router } from '@angular/router';
import { CouponApiService } from '../../../services/coupon-api';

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
  ],
  providers: [ConfirmationService],
  templateUrl: './create-coupons-page.html',
  styleUrl: './create-coupons-page.scss',
})
export class CreateCouponsPage implements OnInit {
  private titleService = inject(Title);

  @Input() mode: 'create' | 'edit' = 'create';
  @Input() id: string | null = null;
  @Output() cancelled = new EventEmitter<void>();
  @Output() saved = new EventEmitter<CouponPayload>();

  private fb = inject(FormBuilder);
  private confirmationService = inject(ConfirmationService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private couponApi = inject(CouponApiService);

  form!: FormGroup;
  formSubmitted = false;
  returnUrl = '/promotions/coupons';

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

  categoryOptions = [
    { label: 'Plywood', value: 'plywood' },
    { label: 'Hardware', value: 'hardware' },
    { label: 'Paint', value: 'paint' },
  ];

  productOptions = [
    { label: 'Oak Marine Laminated Plywood', value: 'Oak Marine Laminated Plywood' },
    { label: 'White Gray Marble Laminated Plywood', value: 'White Gray Marble Laminated Plywood' },
    { label: 'Narra Solid Plywood', value: 'Narra Solid Plywood' },
  ];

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
    this.titleService.setTitle(this.mode === 'edit' ? 'Edit Coupon | Pentacore' : 'Create Coupon | Pentacore');
    this.returnUrl = this.route.snapshot.queryParamMap.get('returnUrl') ?? '/promotions/coupons';

    this.form = this.fb.group(
      {
        // Basic
        couponCode: ['', Validators.required],
        couponType: [null, Validators.required],
        // Discount
        discountValue: [null, [Validators.required, Validators.min(0.01)]],
        discountCap: [null],
        minimumPurchaseValue: [null],
        // Applicability
        applyToCategory: [null],
        applyToProducts: [null],
        applyToAllProducts: [false],
        // Eligibility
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
        // Validity
        validityMode: ['duration'],
        durationDays: [null],
        validityStart: [null],
        validityEnd: [null],
        // Points
        pointsRequired: [null],
        // Redemption
        redemptionPerUser: [false],
        totalRedemptions: [false],
        // Status
        enableImmediately: [false],
      },
      {
        validators: [
          dateRangeValidator('eventStartDate', 'eventEndDate'),
          dateRangeValidator('validityStart', 'validityEnd'),
        ],
      }
    );

    if (this.mode === 'edit' && this.id) {
      this.loadCouponData(this.id);
    }
  }

  private loadCouponData(id: string): void {
    this.couponApi.get(id).subscribe((coupon) => {
      let discountValue = null;
      if (coupon.couponType === 'percentage') {
        discountValue = coupon.percentageCoupon ? coupon.percentageCoupon.percentage * 100 : 0;
      } else {
        discountValue = coupon.valueCoupon ? coupon.valueCoupon.value : 0;
      }

      this.form.patchValue({
        couponCode: coupon.code,
        couponType: coupon.couponType,
        discountValue: discountValue,
        discountCap: coupon.maximumDiscount,
        minimumPurchaseValue: coupon.minimumPurchaseAmount,
        validityStart: coupon.validityStart ? new Date(coupon.validityStart) : null,
        validityEnd: coupon.validityEnd ? new Date(coupon.validityEnd) : null,
        validityMode: coupon.validityStart ? 'custom' : 'duration',
      });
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

  onSave(): void {
    this.formSubmitted = true;

    if (this.form.invalid) return;

    const raw = this.form.value;
    const dto: any = {
      code: raw.couponCode,
      name: raw.couponCode,
      couponType: raw.couponType,
      validityStart: (raw.validityStart || raw.eventStartDate || new Date()).toISOString(),
      validityEnd: (raw.validityEnd || raw.eventEndDate || new Date()).toISOString(),
      minimumPurchaseAmount: raw.minimumPurchaseValue || 0,
      maximumDiscount: raw.discountCap,
    };

    if (raw.couponType === 'percentage') {
      dto.percentage = raw.discountValue / 100;
    } else {
      dto.value = raw.discountValue;
    }

    if (this.mode === 'edit' && this.id) {
      const updateObs = raw.couponType === 'percentage' 
        ? this.couponApi.updatePercentageCoupon(this.id, dto)
        : this.couponApi.updateValueCoupon(this.id, dto);

      updateObs.subscribe({
        next: () => {
          this.router.navigateByUrl(this.returnUrl);
        },
        error: (err) => console.error('Error updating coupon', err),
      });
    } else {
      this.couponApi.create(dto).subscribe({
        next: () => {
          this.router.navigateByUrl(this.returnUrl);
        },
        error: (err) => console.error('Error saving coupon', err),
      });
    }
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
        accept: () => this.router.navigateByUrl(this.returnUrl),
      });
    } else {
      this.router.navigateByUrl(this.returnUrl);
    }
  }

  goBack(): void {
    this.onCancel();
  }
}
