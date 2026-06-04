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
import { TooltipModule } from 'primeng/tooltip';
import { WalletApiService, TopUpResponse } from '../../services/wallet-api';
import {
  EWalletChannelCode,
  OverTheCounterChannelCode,
  VirtualAccountChannelCode,
  DirectDebitChannelCode,
  PaymentMethodType,
  CustomerPaymentMethodDto,
} from '@pentacore/models';
import { PaymentMethodsApiService } from '../../../payment/services/payment-methods-api.service';
import { AuthService } from '../../../../core/services/auth-service';
import { getPaymentMethodIcon } from '../../../../shared/utils/payment';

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
    TooltipModule,
  ],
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
  private paymentMethodsApi = inject(PaymentMethodsApiService);
  readonly authService = inject(AuthService);

  step: 1 | 2 | 3 = 1;
  amountForm!: FormGroup;
  formSubmitted = false;
  submitting = false;

  selectedPaymentType: PaymentMethodType | 'SAVED' | '' = '';
  selectedChannel: TopUpPaymentChannel | null = null;
  selectedSavedMethod: CustomerPaymentMethodDto | null = null;
  savedMethods: CustomerPaymentMethodDto[] = [];
  isLoadingSavedMethods = false;

  // Step 3 State
  generatedCode: string | null = null;
  isCopied = false;

  readonly MIN_AMOUNT = 100;

  readonly paymentGroups: {
    label: string;
    shortLabel?: string;
    type: PaymentMethodType;
    icon: string;
    channels: TopUpPaymentChannel[];
  }[] = [
    {
      label: 'E-Wallet',
      shortLabel: 'E-Wallet',
      type: PaymentMethodType.EWALLET,
      icon: 'pi pi-wallet',
      channels: [
        {
          label: 'GCash',
          code: EWalletChannelCode.GCASH,
          type: PaymentMethodType.EWALLET,
          icon: 'gcash',
          maxLimit: 100000,
        },
        {
          label: 'Maya',
          code: EWalletChannelCode.MAYA,
          type: PaymentMethodType.EWALLET,
          icon: 'maya',
          maxLimit: 100000,
        },
      ],
    },
    {
      label: 'Over-the-Counter',
      shortLabel: 'OTC',
      type: PaymentMethodType.OVER_THE_COUNTER,
      icon: 'pi pi-building',
      channels: [
        {
          label: '7-Eleven',
          code: OverTheCounterChannelCode.SEVEN_ELEVEN,
          type: PaymentMethodType.OVER_THE_COUNTER,
          icon: '7eleven',
          maxLimit: 50000,
        },
        {
          label: 'Cebuana',
          code: OverTheCounterChannelCode.CEBUANA,
          type: PaymentMethodType.OVER_THE_COUNTER,
          icon: 'cebuana',
          maxLimit: 30000,
        },
        {
          label: 'Palawan',
          code: OverTheCounterChannelCode.PALAWAN,
          type: PaymentMethodType.OVER_THE_COUNTER,
          icon: 'palawan',
          maxLimit: 20000,
        },
        {
          label: 'MLhuillier',
          code: OverTheCounterChannelCode.MLHUILLIER,
          type: PaymentMethodType.OVER_THE_COUNTER,
          icon: 'mlhuillier',
          maxLimit: 150000,
        },
        {
          label: 'ECPay',
          code: OverTheCounterChannelCode.ECPAY,
          type: PaymentMethodType.OVER_THE_COUNTER,
          icon: 'ecpay',
          maxLimit: 50000,
        },
        {
          label: 'LBC',
          code: OverTheCounterChannelCode.LBC,
          type: PaymentMethodType.OVER_THE_COUNTER,
          icon: 'lbc',
          maxLimit: 300000,
        },
      ],
    },
    {
      label: 'Bank Transfer',
      shortLabel: 'Bank',
      type: PaymentMethodType.DIRECT_DEBIT,
      icon: 'pi pi-building-columns',
      channels: [
        {
          label: 'BPI',
          code: DirectDebitChannelCode.BPI,
          type: PaymentMethodType.DIRECT_DEBIT,
          icon: 'bpi',
        },
        {
          label: 'UnionBank',
          code: DirectDebitChannelCode.UNIONBANK,
          type: PaymentMethodType.DIRECT_DEBIT,
          icon: 'ubp',
        },
        {
          label: 'RCBC',
          code: DirectDebitChannelCode.RCBC,
          type: PaymentMethodType.DIRECT_DEBIT,
          icon: 'rcbc',
        },
        {
          label: 'BDO',
          code: VirtualAccountChannelCode.BDO,
          type: PaymentMethodType.VIRTUAL_ACCOUNT,
          icon: 'bdo',
        },
        {
          label: 'Metrobank',
          code: VirtualAccountChannelCode.METROBANK,
          type: PaymentMethodType.VIRTUAL_ACCOUNT,
          icon: 'metrobank',
        },
        {
          label: 'Security Bank',
          code: VirtualAccountChannelCode.SECURITY_BANK,
          type: PaymentMethodType.VIRTUAL_ACCOUNT,
          icon: 'security_bank',
        },
      ],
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
      this.selectedSavedMethod = null;
      this.savedMethods = [];
      this.generatedCode = null;
      this.amountForm = this.fb.group({
        amount: [null, [Validators.required, Validators.min(this.MIN_AMOUNT)]],
      });
      this.loadSavedMethods();
    }
  }

  public loadSavedMethods(): void {
    if (!this.authService.isLoggedIn()) return;
    this.isLoadingSavedMethods = true;
    this.paymentMethodsApi.index().subscribe({
      next: res => {
        this.savedMethods = (res.data ?? []).filter(m => m.status === 'ACTIVE');
        this.isLoadingSavedMethods = false;
      },
      error: () => {
        this.isLoadingSavedMethods = false;
      },
    });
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

  selectPaymentType(type: PaymentMethodType | 'SAVED'): void {
    this.selectedPaymentType = type;
    this.selectedChannel = null;
    if (type === 'SAVED') {
      const def = this.savedMethods.find(m => m.isDefault) ?? this.savedMethods[0] ?? null;
      this.selectedSavedMethod = def;
    } else {
      this.selectedSavedMethod = null;
    }
  }

  selectChannel(channel: TopUpPaymentChannel): void {
    if (this.isChannelDisabled(channel)) return;
    this.selectedChannel = channel;
    const match = this.getMatchingSavedMethod(channel);
    this.selectedSavedMethod = match;
  }

  selectSavedMethod(method: CustomerPaymentMethodDto): void {
    this.selectedSavedMethod = method;
    this.selectedChannel = null;
  }

  isChannelDisabled(ch: TopUpPaymentChannel): boolean {
    if (!ch.maxLimit) return false;
    return this.amount > ch.maxLimit;
  }

  getMatchingSavedMethod(ch: TopUpPaymentChannel): CustomerPaymentMethodDto | null {
    return (
      this.savedMethods.find(
        m =>
          m.channelCode === ch.code &&
          (m.type === ch.type ||
            (m.type === PaymentMethodType.DIRECT_DEBIT &&
              ch.type === PaymentMethodType.VIRTUAL_ACCOUNT))
      ) ?? null
    );
  }

  getSavedMethodIcon(method: CustomerPaymentMethodDto): string {
    return getPaymentMethodIcon(method.channelCode);
  }

  getChannelIcon(ch: TopUpPaymentChannel): string {
    return getPaymentMethodIcon(ch.icon);
  }

  getSelectedPaymentLabel(): string {
    if (this.selectedSavedMethod) return this.selectedSavedMethod.displayName;
    return this.selectedChannel?.label ?? 'the selected payment method';
  }

  getChannelTooltip(ch: TopUpPaymentChannel): string {
    if (this.isChannelDisabled(ch)) {
      return `This method supports up to ₱${(ch.maxLimit || 0).toLocaleString()}. Your amount is ₱${this.amount.toLocaleString()}.`;
    }
    const saved = this.getMatchingSavedMethod(ch);
    if (saved) {
      return `Pay using saved ${ch.label} (${saved.maskedAccount || 'linked account'})`;
    }
    return '';
  }

  onCashIn(): void {
    if (!this.selectedChannel && !this.selectedSavedMethod) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Payment Method Required',
        detail: 'Select a payment channel before proceeding with cash in.',
      });
      return;
    }

    this.confirmationService.confirm({
      header: 'Confirm Cash In',
      message: `Proceed with cash in of Php ${this.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })} using ${this.getSelectedPaymentLabel()}?`,
      icon: 'pi pi-wallet',
      acceptLabel: 'Proceed',
      rejectLabel: 'Review',
      accept: () => {
        this.submitting = true;

        const request$ = this.selectedSavedMethod
          ? this.walletApi.topUp(this.amount, undefined, undefined, this.selectedSavedMethod.id)
          : this.walletApi.topUp(
              this.amount,
              this.selectedChannel!.type,
              this.selectedChannel!.code
            );

        request$.subscribe({
          next: res => {
            this.submitting = false;

            interface XenditTopUpResponse extends TopUpResponse {
              paymentMethod?: {
                overTheCounter?: {
                  channelProperties?: {
                    paymentCode?: string | null;
                  };
                };
                virtualAccount?: {
                  channelProperties?: {
                    virtualAccountNumber?: string | null;
                  };
                };
              };
              payment_method?: {
                over_the_counter?: {
                  channel_properties?: {
                    payment_code?: string | null;
                  };
                };
                virtual_account?: {
                  channel_properties?: {
                    virtual_account_number?: string | null;
                  };
                };
              };
            }

            const raw = res as XenditTopUpResponse;
            const otcCode =
              raw.paymentMethod?.overTheCounter?.channelProperties?.paymentCode ??
              raw.payment_method?.over_the_counter?.channel_properties?.payment_code ??
              null;
            const vaCode =
              raw.paymentMethod?.virtualAccount?.channelProperties?.virtualAccountNumber ??
              raw.payment_method?.virtual_account?.channel_properties?.virtual_account_number ??
              null;

            const code = otcCode ?? vaCode;

            if (code) {
              this.generatedCode = code;
              this.step = 3;
              this.messageService.add({
                severity: 'success',
                summary: 'Payment Code Generated',
                detail: 'Please follow the instructions to complete your cash-in.',
                life: 5000,
              });
            } else {
              const redirectUrl = res.actions?.find(
                a => a.urlType === 'WEB' || a.urlType === 'MOBILE' || a.urlType === 'DEEPLINK'
              )?.url;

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
            }
          },
          error: err => {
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

  copyCode(): void {
    if (!this.generatedCode) return;
    navigator.clipboard.writeText(this.generatedCode).then(() => {
      this.isCopied = true;
      this.messageService.add({
        severity: 'success',
        summary: 'Copied!',
        detail: 'Payment code copied to clipboard.',
        life: 2000,
      });
      setTimeout(() => {
        this.isCopied = false;
      }, 2000);
    });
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
    if (!this.amountForm) {
      return false;
    }

    return (
      !!this.amount ||
      this.step === 2 ||
      this.selectedChannel !== null ||
      this.selectedPaymentType !== ''
    );
  }

  private closeDialog(): void {
    this.visibleChange.emit(false);
  }
}
