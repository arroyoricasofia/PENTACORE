import {
  Component,
  computed,
  effect,
  inject,
  input,
  model,
  OnInit,
  signal,
  untracked,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TooltipModule } from 'primeng/tooltip';
import { CheckoutStore } from '../../store/checkout.store';
import { AuthService } from '../../../../core/services/auth-service';
import { PaymentMethodsApiService } from '../../../payment/services/payment-methods-api.service';
import {
  CustomerPaymentMethodDto,
  PaymentMethodType,
  EWalletChannelCode,
  OverTheCounterChannelCode,
  DirectDebitChannelCode,
  VirtualAccountChannelCode,
} from '@pentacore/models';
import { getPaymentMethodIcon } from '../../../../shared/utils/payment';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

export interface XenditPaymentChannel {
  label: string;
  code: string;
  type: PaymentMethodType;
  icon: string;
  maxLimit?: number;
  minLimit?: number;
}

export const PAYMENT_GROUPS: {
  label: string;
  type: PaymentMethodType;
  icon: string;
  channels: XenditPaymentChannel[];
}[] = [
  {
    label: 'E-Wallet',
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
    type: PaymentMethodType.OVER_THE_COUNTER,
    icon: 'pi pi-building',
    channels: [
      {
        label: '7-Eleven',
        code: OverTheCounterChannelCode.SEVEN_ELEVEN,
        type: PaymentMethodType.OVER_THE_COUNTER,
        icon: '7eleven',
        maxLimit: 50000,
        minLimit: 50,
      },
      {
        label: 'Cebuana',
        code: OverTheCounterChannelCode.CEBUANA,
        type: PaymentMethodType.OVER_THE_COUNTER,
        icon: 'cebuana',
        maxLimit: 30000,
        minLimit: 50,
      },
      {
        label: 'Palawan',
        code: OverTheCounterChannelCode.PALAWAN,
        type: PaymentMethodType.OVER_THE_COUNTER,
        icon: 'palawan',
        maxLimit: 20000,
        minLimit: 50,
      },
      {
        label: 'MLhuillier',
        code: OverTheCounterChannelCode.MLHUILLIER,
        type: PaymentMethodType.OVER_THE_COUNTER,
        icon: 'mlhuillier',
        maxLimit: 150000,
        minLimit: 50,
      },
      {
        label: 'ECPay',
        code: OverTheCounterChannelCode.ECPAY,
        type: PaymentMethodType.OVER_THE_COUNTER,
        icon: 'ecpay',
        maxLimit: 50000,
        minLimit: 50,
      },
      {
        label: 'LBC',
        code: OverTheCounterChannelCode.LBC,
        type: PaymentMethodType.OVER_THE_COUNTER,
        icon: 'lbc',
        maxLimit: 300000,
        minLimit: 50,
      },
    ],
  },
  {
    label: 'Cheque Deposit',
    type: PaymentMethodType.CHEQUE,
    icon: 'pi pi-file',
    channels: [
      {
        label: 'Cheque Deposit',
        code: 'CHEQUE',
        type: PaymentMethodType.CHEQUE,
        icon: 'cheque',
      },
    ],
  },
  {
    label: 'Bank Transfer',
    type: PaymentMethodType.DIRECT_DEBIT,
    icon: 'pi pi-building-columns',
    channels: [
      {
        label: 'BPI',
        code: DirectDebitChannelCode.BPI,
        type: PaymentMethodType.DIRECT_DEBIT,
        icon: 'bpi',
        minLimit: 50,
      },
      {
        label: 'UnionBank',
        code: DirectDebitChannelCode.UNIONBANK,
        type: PaymentMethodType.DIRECT_DEBIT,
        icon: 'ubp',
        minLimit: 50,
      },
      {
        label: 'RCBC',
        code: DirectDebitChannelCode.RCBC,
        type: PaymentMethodType.DIRECT_DEBIT,
        icon: 'rcbc',
        minLimit: 50,
      },
      {
        label: 'BDO',
        code: VirtualAccountChannelCode.BDO,
        type: PaymentMethodType.VIRTUAL_ACCOUNT,
        icon: 'bdo',
        minLimit: 50,
      },
      {
        label: 'Metrobank',
        code: VirtualAccountChannelCode.METROBANK,
        type: PaymentMethodType.VIRTUAL_ACCOUNT,
        icon: 'metrobank',
        minLimit: 50,
      },
      {
        label: 'Security Bank',
        code: VirtualAccountChannelCode.SECURITY_BANK,
        type: PaymentMethodType.VIRTUAL_ACCOUNT,
        icon: 'security_bank',
        minLimit: 50,
      },
    ],
  },
  {
    label: 'E-Wallet',
    type: PaymentMethodType.PENTACORE_WALLET,
    icon: 'pi pi-wallet',
    channels: [
      {
        label: 'Pay with Wallet Balance',
        code: 'INTERNAL',
        type: PaymentMethodType.PENTACORE_WALLET,
        icon: 'wallet',
      },
    ],
  },
];

@Component({
  selector: 'app-payment-method-select',
  standalone: true,
  imports: [CommonModule, RouterModule, ButtonModule, TooltipModule],
  templateUrl: './payment-method-select.html',
  styleUrl: './payment-method-select.scss',
})
export class PaymentMethodSelect implements OnInit {
  readonly checkoutStore = inject(CheckoutStore);
  private readonly authService = inject(AuthService);
  private readonly paymentMethodsApi = inject(PaymentMethodsApiService);
  protected brandThemeService = inject(BrandThemeService);

  readonly SAVED_METHOD_TYPE = 'SAVED' as const;

  // Inputs & Model Signals
  total = input.required<number>();
  selectedPaymentType = model<PaymentMethodType | 'SAVED' | ''>('');
  selectedChannel = model<XenditPaymentChannel | null>(null);
  selectedSavedMethod = model<CustomerPaymentMethodDto | null>(null);

  // Saved payment methods state
  savedMethods = signal<CustomerPaymentMethodDto[]>([]);
  isLoadingSavedMethods = signal(false);

  // Derived state
  userId = computed(() => this.authService.currentUser()?.id || '');
  walletBalance = computed(() => this.checkoutStore.customerProfile()?.walletBalance ?? 0);
  activeSavedMethods = computed(() => this.savedMethods().filter(m => m.status === 'ACTIVE'));
  hasSavedMethods = computed(() => this.activeSavedMethods().length > 0);

  readonly paymentGroups = computed(() => {
    const brandName = this.brandThemeService.companyName() || 'Pentacore';
    return PAYMENT_GROUPS.map(group => {
      if (group.type === PaymentMethodType.PENTACORE_WALLET) {
        return { ...group, label: `${brandName} E-Wallet` };
      }
      return group;
    });
  });

  constructor() {
    // Auto-select the saved payment method if the user selects its corresponding channel
    // under non-SAVED tabs (e.g. GCash in E-Wallet tab).
    effect(() => {
      const type = this.selectedPaymentType();
      const channel = this.selectedChannel();
      const methods = this.activeSavedMethods();

      if (type !== 'SAVED') {
        if (channel) {
          const match = methods.find(
            m =>
              m.channelCode === channel.code &&
              (m.type === channel.type ||
                (m.type === PaymentMethodType.DIRECT_DEBIT &&
                  channel.type === PaymentMethodType.VIRTUAL_ACCOUNT))
          );
          untracked(() => {
            this.selectedSavedMethod.set(match || null);
          });
        } else {
          untracked(() => {
            this.selectedSavedMethod.set(null);
          });
        }
      }
    });
  }

  ngOnInit() {
    if (this.userId()) {
      this.loadSavedMethods();
    }
  }

  get activePaymentGroup() {
    return this.paymentGroups().find(g => g.type === this.selectedPaymentType()) ?? null;
  }

  loadSavedMethods(): void {
    this.isLoadingSavedMethods.set(true);
    this.paymentMethodsApi.index().subscribe({
      next: res => {
        const list = res.data ?? [];
        this.savedMethods.set(list);
        this.isLoadingSavedMethods.set(false);

        const current = this.selectedSavedMethod();
        if (current && !current.displayName) {
          const match = list.find(m => m.id === current.id);
          if (match) this.selectedSavedMethod.set(match);
        }

        // If we are currently on the SAVED tab and have no method selected, auto-select the default
        const activeList = list.filter(m => m.status === 'ACTIVE');
        if (
          this.selectedPaymentType() === 'SAVED' &&
          !this.selectedSavedMethod() &&
          activeList.length > 0
        ) {
          const def = activeList.find(m => m.isDefault) ?? activeList[0];
          this.selectedSavedMethod.set(def);
        }
      },
      error: () => {
        this.isLoadingSavedMethods.set(false);
      },
    });
  }

  selectPaymentType(type: PaymentMethodType | 'SAVED') {
    this.selectedPaymentType.set(type);
    if (type === 'SAVED') {
      this.selectedChannel.set(null);
      const def =
        this.activeSavedMethods().find(m => m.isDefault) ?? this.activeSavedMethods()[0] ?? null;
      this.selectedSavedMethod.set(def);
    } else if (type === PaymentMethodType.PENTACORE_WALLET) {
      this.selectedSavedMethod.set(null);
      const group = this.paymentGroups().find(g => g.type === type);
      if (group && group.channels.length > 0) {
        this.selectedChannel.set(group.channels[0]);
      }
    } else {
      this.selectedSavedMethod.set(null);
      this.selectedChannel.set(null);
    }
  }

  selectSavedMethod(method: CustomerPaymentMethodDto) {
    this.selectedSavedMethod.set(method);
    this.selectedChannel.set(null);
  }

  selectChannel(channel: XenditPaymentChannel) {
    if (this.isChannelDisabled(channel)) return;
    this.selectedChannel.set(channel);
  }

  isChannelDisabled(ch: XenditPaymentChannel): boolean {
    if (ch.type === PaymentMethodType.PENTACORE_WALLET) {
      return this.total() > this.walletBalance();
    }
    const total = this.total();
    if (ch.minLimit && total < ch.minLimit) return true;
    return !!(ch.maxLimit && total > ch.maxLimit);

  }

  getMatchingSavedMethod(ch: XenditPaymentChannel): CustomerPaymentMethodDto | null {
    return (
      this.activeSavedMethods().find(m => m.type === ch.type && m.channelCode === ch.code) ?? null
    );
  }

  getChannelTooltip(ch: XenditPaymentChannel): string {
    if (ch.type === PaymentMethodType.PENTACORE_WALLET) {
      if (this.total() > this.walletBalance()) return 'Insufficient wallet balance.';
      return 'Use your available balance.';
    }
    const total = this.total();
    if (ch.minLimit && total < ch.minLimit) {
      return `Minimum order of ₱${ch.minLimit.toFixed(2)} required.`;
    }
    if (ch.maxLimit && total > ch.maxLimit) {
      return `Maximum limit of ₱${ch.maxLimit.toLocaleString()} reached.`;
    }
    const saved = this.getMatchingSavedMethod(ch);
    if (saved) {
      return `Pay using saved ${ch.label} (${saved.maskedAccount || 'linked account'})`;
    }
    return `Pay via ${ch.label}`;
  }

  getSavedMethodIcon(method: CustomerPaymentMethodDto): string {
    return getPaymentMethodIcon(method.channelCode);
  }

  getChannelIcon(ch: XenditPaymentChannel): string {
    return getPaymentMethodIcon(ch.icon);
  }
}
