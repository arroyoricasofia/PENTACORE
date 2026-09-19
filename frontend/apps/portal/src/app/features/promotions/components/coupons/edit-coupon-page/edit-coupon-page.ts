import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject, ChangeDetectorRef } from '@angular/core';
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
  UpdateValueCouponRequest,
  UpdatePercentageCouponRequest,
} from '@pentacore/validators';
import { CouponType, Coupon } from '@pentacore/models';
import { SkeletonModule } from 'primeng/skeleton';
import { MultiSelectModule } from 'primeng/multiselect';
import { forkJoin, finalize, timeout } from 'rxjs';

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

interface SelectOption {
  label: string;
  value: string | number;
}

import { ToastModule } from 'primeng/toast';
import {BrandThemeService} from '../../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-edit-coupon-page',
  standalone: true,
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
    ToastModule,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './edit-coupon-page.html',
  styleUrl: './edit-coupon-page.scss',
})
export class EditCouponPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private fb = inject(FormBuilder);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private couponApi = inject(CouponApiService);
  private productApi = inject(ProductApiService);
  private categoryApi = inject(CategoriesApiService);
  private cdr = inject(ChangeDetectorRef);

  form!: FormGroup;
  formSubmitted = false;
  apiError: string | null = null;
  formLoading = false;
  couponId: string | null = null;

  couponTypes: SelectOption[] = [
    { label: 'Percentage Discount', value: 'percentage' },
    { label: 'Fixed Value Discount', value: 'value' },
  ];

  minStartDate: Date = (() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  })();

  minEndDate: Date = (() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  })();

  productOptions: SelectOption[] = [];
  categoryOptions: SelectOption[] = [];

  ngOnInit(): void {
    this.titleService.setTitle(`Edit Coupon | ${this.brandThemeService.companyName()}`);
    this.couponId = this.route.snapshot.paramMap.get('coupon-id');

    this.initForm();
    if (this.couponId) {
      this.loadInitialData();
    } else {
      this.apiError = 'No coupon ID provided.';
    }
  }

  private initForm(): void {
    this.form = this.fb.group(
      {
        couponCode: [{ value: '', disabled: true }, [Validators.required]],
        couponType: [{ value: 'percentage', disabled: true }, [Validators.required]],
        discountValue: [null, [Validators.required, Validators.min(0.01)]],
        discountCap: [null],
        minimumPurchaseValue: [null],

        status: ['ACTIVE', [Validators.required]],

        neverExpires: [false],
        validityStart: [null],
        validityEnd: [null],

        applicabilityType: ['all', [Validators.required]],
        productIds: [[]],
        categoryIds: [[]],

        redemptionPerUser: [false],
        totalRedemptions: [false],
        totalRedemptionsLimit: [null],
      },
      { validators: dateRangeValidator('validityStart', 'validityEnd') }
    );

    this.form.get('validityStart')?.valueChanges.subscribe(startVal => {
      if (startVal) {
        const startDate = new Date(startVal);
        startDate.setHours(0, 0, 0, 0);
        this.minEndDate = startDate;

        const currentEnd = this.form.get('validityEnd')?.value;
        if (currentEnd) {
          const endDate = new Date(currentEnd);
          endDate.setHours(0, 0, 0, 0);
          if (endDate < startDate) {
            this.form.get('validityEnd')?.setValue(startDate);
          }
        }
      } else {
        this.minEndDate = this.minStartDate;
      }
    });

    this.form.get('neverExpires')?.valueChanges.subscribe(neverExpires => {
      const start = this.form.get('validityStart');
      const end = this.form.get('validityEnd');
      if (neverExpires) {
        start?.clearValidators();
        end?.clearValidators();
        start?.setValue(null);
        end?.setValue(null);
      } else {
        start?.setValidators([Validators.required]);
        end?.setValidators([Validators.required]);
      }
      start?.updateValueAndValidity();
      end?.updateValueAndValidity();
    });

    this.form.get('applicabilityType')?.valueChanges.subscribe(type => {
      const products = this.form.get('productIds');
      const categories = this.form.get('categoryIds');

      if (type === 'products') {
        products?.setValidators([Validators.required]);
        categories?.clearValidators();
        categories?.setValue([]);
      } else if (type === 'categories') {
        categories?.setValidators([Validators.required]);
        products?.clearValidators();
        products?.setValue([]);
      } else {
        products?.clearValidators();
        categories?.clearValidators();
        products?.setValue([]);
        categories?.setValue([]);
      }

      products?.updateValueAndValidity();
      categories?.updateValueAndValidity();
    });

    this.form.get('totalRedemptions')?.valueChanges.subscribe(enabled => {
      const limitCtrl = this.form.get('totalRedemptionsLimit');
      if (enabled) {
        limitCtrl?.setValidators([Validators.required, Validators.min(1)]);
      } else {
        limitCtrl?.clearValidators();
        limitCtrl?.setValue(null);
      }
      limitCtrl?.updateValueAndValidity();
    });
  }

  private loadInitialData(): void {
    this.formLoading = true;
    this.apiError = null;

    const requests = {
      products: this.productApi.getAll({ page_size: 100, status: undefined }),
      categories: this.categoryApi.getAll(),
      coupon: this.couponApi.get(this.couponId!),
    };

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

          this.patchForm(data.coupon);
        },
        error: err => {
          console.error('[EditCouponPage] Error loading data:', err);
          this.apiError =
            err.name === 'TimeoutError'
              ? 'The server took too long to respond. Please check your connection and try again.'
              : 'Failed to load coupon details. Please refresh the page.';
          this.cdr.markForCheck();
        },
      });
  }

  private patchForm(coupon: Coupon): void {
    const isPercentage = coupon.couponType === CouponType.PERCENTAGE;
    const rawPct = parseFloat(coupon.percentageCoupon?.percentage || '0');
    const discountVal = isPercentage
      ? (rawPct <= 1 ? rawPct * 100 : rawPct)
      : parseFloat(coupon.valueCoupon?.value || '0');

    let applicabilityType = 'all';
    let productIds: number[] = [];
    let categoryIds: number[] = [];

    if (coupon.products && coupon.products.length > 0) {
      applicabilityType = 'products';
      productIds = coupon.products.map(p => p.id);
    } else if (coupon.categories && coupon.categories.length > 0) {
      applicabilityType = 'categories';
      categoryIds = coupon.categories.map(c => c.id);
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
      status: coupon.status?.toUpperCase() === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
      neverExpires: neverExpires,
      validityStart: coupon.validityStart ? new Date(coupon.validityStart) : null,
      validityEnd: coupon.validityEnd ? new Date(coupon.validityEnd) : null,
      applicabilityType: applicabilityType,
      productIds: productIds,
      categoryIds: categoryIds,
      redemptionPerUser: coupon.redemptionPerUser ?? false,
      totalRedemptions: coupon.totalRedemptionsAllowed ?? false,
      totalRedemptionsLimit: coupon.totalRedemptionsLimit ?? null,
    });
  }

  isInvalid(controlName: string): boolean {
    const control = this.form.get(controlName);
    return !!(
      control &&
      control.invalid &&
      (control.touched || control.dirty || this.formSubmitted)
    );
  }

  getError(controlName: string): string {
    const control = this.form.get(controlName);
    if (!control || !control.errors) return '';
    if (control.errors['required']) return 'This field is required.';
    if (control.errors['min']) return `Value must be at least ${control.errors['min'].min}.`;
    return 'Invalid value.';
  }

  onSubmit(): void {
    this.formSubmitted = true;
    if (this.form.invalid || !this.couponId) {
      this.form.markAllAsTouched();
      return;
    }

    const raw = this.form.getRawValue();

    this.confirmationService.confirm({
      header: 'Confirm Coupon Update',
      message: 'Save the changes to this coupon now?',
      icon: 'pi pi-ticket',
      acceptLabel: 'Save Coupon',
      rejectLabel: 'Review Again',
      acceptButtonStyleClass: 'p-button-primary',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.saveUpdate(raw);
      },
    });
  }

  private saveUpdate(raw: Record<string, unknown>): void {
    if (!this.couponId) return;

    const couponCode = (raw['couponCode'] as string) || '';
    const neverExpires = !!raw['neverExpires'];
    const validityStart = neverExpires ? undefined : (raw['validityStart'] as Date | undefined);
    const validityEnd = neverExpires ? undefined : (raw['validityEnd'] as Date | undefined);
    const minimumPurchaseValue = (raw['minimumPurchaseValue'] as number) ?? 0;
    const discountCap = (raw['discountCap'] as number) ?? null;
    const status = ((raw['status'] as string) ?? 'ACTIVE') as 'ACTIVE' | 'INACTIVE';
    const redemptionPerUser = !!raw['redemptionPerUser'];
    const totalRedemptions = !!raw['totalRedemptions'];
    const totalRedemptionsLimit = totalRedemptions ? (raw['totalRedemptionsLimit'] as number) : null;
    const applicabilityType = raw['applicabilityType'] as string;
    const productIds = applicabilityType === 'products' ? (raw['productIds'] as number[]) : null;
    const categoryIds = applicabilityType === 'categories' ? (raw['categoryIds'] as number[]) : null;
    const couponType = raw['couponType'] as string;
    const discountValue = (raw['discountValue'] as number) || 0;

    const baseDto = {
      name: couponCode,
      validityStart,
      validityEnd,
      minimumPurchaseAmount: minimumPurchaseValue,
      maximumDiscount: discountCap,
      status,
      redemptionPerUser,
      totalRedemptionsAllowed: totalRedemptions,
      totalRedemptionsLimit,
      productIds,
      categoryIds,
    };

    if (couponType === 'percentage') {
      const percentageDecimal = discountValue > 1 ? discountValue / 100 : discountValue;

      const dto: UpdatePercentageCouponRequest = {
        ...baseDto,
        percentage: percentageDecimal,
      };

      this.couponApi.updatePercentageCoupon(this.couponId, dto).subscribe({
        next: () => this.handleSaveSuccess(),
        error: (err: unknown) => this.handleSaveError(err),
      });
    } else {
      const dto: UpdateValueCouponRequest = {
        ...baseDto,
        value: discountValue,
      };

      this.couponApi.updateValueCoupon(this.couponId, dto).subscribe({
        next: () => this.handleSaveSuccess(),
        error: (err: unknown) => this.handleSaveError(err),
      });
    }
  }

  private handleSaveSuccess(): void {
    this.messageService.add({
      severity: 'success',
      summary: 'Coupon Updated',
      detail: 'The coupon has been updated successfully.',
    });

    setTimeout(() => {
      if (this.couponId) {
        this.router.navigate(['/promotions/coupons', this.couponId]);
      } else {
        this.router.navigate(['/promotions/coupons']);
      }
    }, 1000);
  }

  private handleSaveError(err: unknown): void {
    console.error('[EditCouponPage] Save error:', err);
    const errorObj = err as { error?: { message?: string } };
    this.apiError = errorObj?.error?.message || 'Failed to update coupon. Please check your inputs.';
    this.messageService.add({
      severity: 'error',
      summary: 'Update Failed',
      detail: this.apiError || 'An error occurred while saving.',
    });
    this.cdr.markForCheck();
  }

  onCancel(): void {
    if (this.couponId) {
      this.router.navigate(['/promotions/coupons', this.couponId]);
    } else {
      this.router.navigate(['/promotions/coupons']);
    }
  }
}
