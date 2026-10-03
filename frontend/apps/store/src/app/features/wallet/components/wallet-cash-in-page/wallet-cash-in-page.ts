import {
  Component,
  computed,
  EventEmitter,
  inject,
  Input,
  OnChanges,
  OnDestroy,
  Output,
  signal,
  SimpleChanges,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { ConfirmationService, MessageService } from 'primeng/api';
import { TooltipModule } from 'primeng/tooltip';
import { ImageModule } from 'primeng/image';
import { WalletApiService } from '../../services/wallet-api';
import { AuthService } from '../../../../core/services/auth-service';
import { getPaymentMethodIcon } from '../../../../shared/utils/payment';
import { getImageUrl } from '../../../../core/services/get-image-url';
import { PaymentChannel, PaymentDestination } from '@pentacore/models';

@Component({
  selector: 'app-wallet-cash-in-page',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    DialogModule,
    ButtonModule,
    InputNumberModule,
    TooltipModule,
    ImageModule,
  ],
  templateUrl: './wallet-cash-in-page.html',
  styleUrl: './wallet-cash-in-page.scss',
})
export class WalletCashInPage implements OnChanges, OnDestroy {
  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() cashInCompleted = new EventEmitter<void>();

  private fb = inject(FormBuilder);
  private router = inject(Router);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  private walletApi = inject(WalletApiService);
  readonly authService = inject(AuthService);

  readonly PaymentChannel = PaymentChannel;
  readonly PaymentDestination = PaymentDestination;

  step: 1 | 2 | 3 = 1;
  submittedApprovalId: string | null = null;

  selectedChannelOption = signal<'DIRECT_BANK' | 'OTHER_BANK' | 'CHEQUE'>('DIRECT_BANK');
  selectedPaymentDestination = signal<PaymentDestination>(PaymentDestination.BDO);

  amountForm!: FormGroup;
  formSubmitted = false;
  submitting = false;

  selectedProofFile: File | null = null;
  proofPreviewUrl: string | null = null;

  readonly MIN_AMOUNT = 100;

  orderTotal = computed(() => Number(this.amount || 0));
  isOtherBankInstapay = computed(() => this.orderTotal() <= 50000);

  bankToBankLabel = computed(() => {
    const dest = this.selectedPaymentDestination();
    if (dest === PaymentDestination.BPI) return 'BPI Account';
    return 'BDO Account';
  });

  bankToBankLogoUrl = computed(() => {
    const dest = this.selectedPaymentDestination();
    if (dest === PaymentDestination.BPI) return '/assets/BPI.svg';
    return '/assets/BDO.svg';
  });

  resolvedPaymentChannel = computed<PaymentChannel>(() => {
    const opt = this.selectedChannelOption();
    if (opt === 'CHEQUE') return PaymentChannel.CHEQUE;
    if (opt === 'OTHER_BANK') {
      return this.isOtherBankInstapay() ? PaymentChannel.INSTAPAY : PaymentChannel.PESONET;
    }
    return PaymentChannel.DIRECT_BANK;
  });

  destinationLogoUrl = computed(() => {
    const dest = this.selectedPaymentDestination();
    if (dest === PaymentDestination.BPI) return '/assets/BPI.svg';
    if (dest === PaymentDestination.BDO) return '/assets/BDO.svg';
    return null;
  });

  bpiLogoUrl = computed(() => getPaymentMethodIcon('bpi'));
  bdoLogoUrl = computed(() => getPaymentMethodIcon('bdo'));
  bpiBannerUrl = computed(() => getImageUrl('uploads/payment_methods/bpi.jpg'));
  bdoBannerUrl = computed(() => getImageUrl('uploads/payment_methods/bdo.jpg'));

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible']?.currentValue === true) {
      this.step = 1;
      this.formSubmitted = false;
      this.submitting = false;
      this.selectedChannelOption.set('DIRECT_BANK');
      this.selectedPaymentDestination.set(PaymentDestination.BDO);
      this.clearProofFile();
      this.amountForm = this.fb.group({
        amount: [null, [Validators.required, Validators.min(this.MIN_AMOUNT)]],
      });
    }
  }

  ngOnDestroy(): void {
    this.clearProofFile();
  }

  get amount(): number {
    return this.amountForm?.get('amount')?.value ?? 0;
  }

  isAmountInvalid(): boolean {
    const c = this.amountForm?.get('amount');
    return !!(c && c.invalid && this.formSubmitted);
  }

  getAmountError(): string {
    const c = this.amountForm?.get('amount');
    if (!c || !c.errors || !this.formSubmitted) return '';
    if (c.errors['required']) return 'Please enter an amount.';
    if (c.errors['min']) return `Minimum amount is ₱${this.MIN_AMOUNT.toLocaleString()}.`;
    return '';
  }

  onClearAmount(): void {
    this.amountForm.get('amount')!.setValue(null);
  }

  onProceed(): void {
    this.formSubmitted = true;
    if (this.amountForm.invalid) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Amount Required',
        detail: `Enter at least Php ${this.MIN_AMOUNT.toLocaleString()} to continue.`,
      });
      return;
    }
    this.step = 2;
  }

  onBack(): void {
    this.step = 1;
  }

  onSelectProofFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Invalid File Type',
        detail: 'Please upload a JPG, PNG, or WebP image.',
      });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.messageService.add({
        severity: 'warn',
        summary: 'File Too Large',
        detail: 'Max image size is 5MB.',
      });
      return;
    }

    this.selectedProofFile = file;
    this.proofPreviewUrl = URL.createObjectURL(file);
  }

  clearProofFile(): void {
    if (this.proofPreviewUrl) {
      URL.revokeObjectURL(this.proofPreviewUrl);
    }
    this.selectedProofFile = null;
    this.proofPreviewUrl = null;
  }

  onSubmitCashIn(): void {
    if (!this.selectedProofFile) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Proof Required',
        detail: 'Please upload your payment proof image before submitting.',
      });
      return;
    }

    if (this.amount < this.MIN_AMOUNT) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Invalid Amount',
        detail: `Minimum amount is ₱${this.MIN_AMOUNT.toLocaleString()}.`,
      });
      return;
    }

    this.submitting = true;
    this.walletApi
      .topUp(
        this.amount,
        this.selectedProofFile,
        this.resolvedPaymentChannel(),
        this.selectedPaymentDestination()
      )
      .subscribe({
        next: res => {
          this.submitting = false;
          this.submittedApprovalId = res?.approvalId || null;
          this.step = 3;
          this.cashInCompleted.emit();
        },
        error: err => {
          this.submitting = false;
          this.messageService.add({
            severity: 'error',
            summary: 'Submission Failed',
            detail: err.error?.message || 'Could not submit cash-in request. Please try again.',
          });
        },
      });
  }

  onTrackInTransactions(): void {
    const id = this.submittedApprovalId;
    this.closeDialog();
    if (id) {
      this.router.navigate(['/account/transactions', id]);
    } else {
      this.router.navigate(['/account/transactions']);
    }
  }

  onClose(): void {
    if (this.step === 3) {
      this.cashInCompleted.emit();
      this.closeDialog();
      return;
    }

    if (!this.hasPendingChanges()) {
      this.closeDialog();
      return;
    }

    this.confirmationService.confirm({
      header: 'Discard Cash In',
      message: 'Close this cash-in flow and discard the current details?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Discard',
      rejectLabel: 'Continue',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => this.closeDialog(),
    });
  }

  private hasPendingChanges(): boolean {
    return !!this.amount || this.step === 2 || this.selectedProofFile !== null;
  }

  private closeDialog(): void {
    this.clearProofFile();
    this.visibleChange.emit(false);
  }
}
