import {
  Component,
  EventEmitter,
  inject,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { WalletApiService } from '../../services/wallet-api';
import {
  EWalletChannelCode,
  OverTheCounterChannelCode,
  VirtualAccountChannelCode,
  PaymentMethodType,
} from '@pentacore/models';

export interface TopUpPaymentChannel {
  label: string;
  code: string;
  type: PaymentMethodType;
  icon: string;
  maxLimit?: number;
}

@Component({
  selector: 'app-wallet-cash-in-page',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    DialogModule,
    ButtonModule,
    InputNumberModule,
    ToastModule,
    TooltipModule,
  ],
  providers: [MessageService],
  templateUrl: './wallet-cash-in-page.html',
  styleUrl: './wallet-cash-in-page.scss',
})
export class WalletCashInPage implements OnChanges {
  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() cashInCompleted = new EventEmitter<void>();

  private fb = inject(FormBuilder);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  private walletApi = inject(WalletApiService);

  step: 1 | 2 = 1;
  amountForm!: FormGroup;
  formSubmitted = false;
  submitting = false;

  selectedPaymentType: PaymentMethodType | '' = '';
  selectedChannel: TopUpPaymentChannel | null = null;

  readonly MIN_AMOUNT = 100;

  readonly paymentGroups: {
    label: string;
    type: PaymentMethodType;
    icon: string;
    channels: TopUpPaymentChannel[];
  }[] = [
    {
      label: 'E-Wallet',
      type: PaymentMethodType.EWALLET,
      icon: 'pi pi-wallet',
      channels: [
        { label: 'GCash', code: EWalletChannelCode.GCASH, type: PaymentMethodType.EWALLET, icon: 'gcash', maxLimit: 100000 },
        { label: 'Maya', code: EWalletChannelCode.MAYA, type: PaymentMethodType.EWALLET, icon: 'maya', maxLimit: 100000 },
        { label: 'ShopeePay', code: EWalletChannelCode.SHOPEEPAY, type: PaymentMethodType.EWALLET, icon: 'shopeepay', maxLimit: 100000 },
        { label: 'GrabPay', code: EWalletChannelCode.GRABPAY, type: PaymentMethodType.EWALLET, icon: 'grabpay', maxLimit: 100000 },
      ]
    },
    {
      label: 'Over-the-Counter',
      type: PaymentMethodType.OVER_THE_COUNTER,
      icon: 'pi pi-building',
      channels: [
        { label: '7-Eleven', code: OverTheCounterChannelCode.SEVEN_ELEVEN, type: PaymentMethodType.OVER_THE_COUNTER, icon: '7eleven', maxLimit: 50000 },
        { label: 'Cebuana', code: OverTheCounterChannelCode.CEBUANA, type: PaymentMethodType.OVER_THE_COUNTER, icon: 'cebuana', maxLimit: 30000 },
        { label: 'Palawan', code: OverTheCounterChannelCode.PALAWAN, type: PaymentMethodType.OVER_THE_COUNTER, icon: 'palawan', maxLimit: 20000 },
        { label: 'MLhuillier', code: OverTheCounterChannelCode.MLHUILLIER, type: PaymentMethodType.OVER_THE_COUNTER, icon: 'mlhuillier', maxLimit: 150000 },
        { label: 'ECPay', code: OverTheCounterChannelCode.ECPAY, type: PaymentMethodType.OVER_THE_COUNTER, icon: 'ecpay', maxLimit: 50000 },
        { label: 'LBC', code: OverTheCounterChannelCode.LBC, type: PaymentMethodType.OVER_THE_COUNTER, icon: 'lbc', maxLimit: 300000 },
      ]
    },
    {
      label: 'Bank Transfer',
      type: PaymentMethodType.VIRTUAL_ACCOUNT,
      icon: 'pi pi-building-columns',
      channels: [
        { label: 'BDO', code: VirtualAccountChannelCode.BDO, type: PaymentMethodType.VIRTUAL_ACCOUNT, icon: 'bdo' },
        { label: 'BPI', code: VirtualAccountChannelCode.BPI, type: PaymentMethodType.VIRTUAL_ACCOUNT, icon: 'bpi' },
        { label: 'UnionBank', code: VirtualAccountChannelCode.UNIONBANK, type: PaymentMethodType.VIRTUAL_ACCOUNT, icon: 'unionbank' },
        { label: 'Metrobank', code: VirtualAccountChannelCode.METROBANK, type: PaymentMethodType.VIRTUAL_ACCOUNT, icon: 'metrobank' },
        { label: 'RCBC', code: VirtualAccountChannelCode.RCBC, type: PaymentMethodType.VIRTUAL_ACCOUNT, icon: 'rcbc' },
        { label: 'Security Bank', code: VirtualAccountChannelCode.SECURITY_BANK, type: PaymentMethodType.VIRTUAL_ACCOUNT, icon: 'security_bank' },
      ]
    },
  ];

  get activePaymentGroup() {
    return this.paymentGroups.find(g => g.type === this.selectedPaymentType) ?? null;
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible']?.currentValue === true) {
      this.step = 1;
      this.formSubmitted = false;
      this.submitting = false;
      this.selectedPaymentType = '';
      this.selectedChannel = null;
      this.amountForm = this.fb.group({
        amount: [null, [Validators.required, Validators.min(this.MIN_AMOUNT)]],
      });
    }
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

  selectPaymentType(type: PaymentMethodType): void {
    this.selectedPaymentType = type;
    this.selectedChannel = null;
  }

  selectChannel(channel: TopUpPaymentChannel): void {
    if (this.isChannelDisabled(channel)) return;
    this.selectedChannel = channel;
  }

  isChannelDisabled(ch: TopUpPaymentChannel): boolean {
    if (!ch.maxLimit) return false;
    return this.amount > ch.maxLimit;
  }

  getChannelTooltip(ch: TopUpPaymentChannel): string {
    if (this.isChannelDisabled(ch)) {
      return `This method supports up to ₱${(ch.maxLimit || 0).toLocaleString()}. Your amount is ₱${this.amount.toLocaleString()}.`;
    }
    return '';
  }

  onCashIn(): void {
    if (!this.selectedChannel) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Payment Method Required',
        detail: 'Select a payment channel before proceeding with cash in.',
      });
      return;
    }

    this.confirmationService.confirm({
      header: 'Confirm Cash In',
      message: `Proceed with cash in of Php ${this.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} using ${this.selectedChannel.label}?`,
      icon: 'pi pi-wallet',
      acceptLabel: 'Proceed',
      rejectLabel: 'Review',
      accept: () => {
        this.submitting = true;

        this.walletApi.topUp(this.amount, this.selectedChannel!.type, this.selectedChannel!.code).subscribe({
          next: (res) => {
            this.submitting = false;

            const redirectUrl = res.actions?.find((a) => a.urlType === 'WEB' || a.urlType === 'MOBILE' || a.urlType === 'DEEPLINK')?.url;

            if (redirectUrl) {
              this.messageService.add({
                severity: 'success',
                summary: 'Top-up Initiated',
                detail: 'Your request was created. Redirecting you to the payment provider now.',
                life: 5000,
              });
              setTimeout(() => {
                window.location.href = redirectUrl;
              }, 250);
            } else {
              this.messageService.add({
                severity: 'success',
                summary: 'Top-up Initiated',
                detail: 'Your top-up request has been submitted.',
                life: 5000,
              });
              this.cashInCompleted.emit();
              this.closeDialog();
            }
          },
          error: (err) => {
            this.submitting = false;
            this.messageService.add({
              severity: 'error',
              summary: 'Top-up Failed',
              detail: err.error?.message || 'Something went wrong. Please try again.',
              life: 5000,
            });
          },
        });
      },
    });
  }

  onClose(): void {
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
    if (!this.amountForm) {
      return false;
    }

    return !!this.amount || this.step === 2 || this.selectedChannel !== null || this.selectedPaymentType !== '';
  }

  private closeDialog(): void {
    this.visibleChange.emit(false);
  }
}
