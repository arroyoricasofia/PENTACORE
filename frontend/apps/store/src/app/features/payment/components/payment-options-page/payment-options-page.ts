import { Component, inject, OnInit, signal, computed, PLATFORM_ID } from '@angular/core';
import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Title } from '@angular/platform-browser';
import { Router, ActivatedRoute } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { MessageService, ConfirmationService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import {
  CustomerPaymentMethodDto,
  PaymentMethodType,
  EWalletChannelCode,
  DirectDebitChannelCode,
} from '@pentacore/models';
import { PaymentMethodsApiService } from '../../services/payment-methods-api.service';
import { getPaymentMethodIcon } from '../../../../shared/utils/payment';

export interface PaymentChannel {
  type: 'EWALLET' | 'DIRECT_DEBIT';
  channelCode: string;
  label: string;
  icon: string;
  description: string;
  requiresRedirect: boolean;
}

export const LINKABLE_CHANNELS: PaymentChannel[] = [
  {
    type: 'EWALLET',
    channelCode: EWalletChannelCode.GCASH,
    label: 'GCash',
    icon: 'gcash',
    description: 'Link your GCash account',
    requiresRedirect: true,
  },
  {
    type: 'EWALLET',
    channelCode: EWalletChannelCode.MAYA,
    label: 'Maya',
    icon: 'maya',
    description: 'Link your Maya account',
    requiresRedirect: true,
  },
  {
    type: 'DIRECT_DEBIT',
    channelCode: DirectDebitChannelCode.BPI,
    label: 'BPI',
    icon: 'bpi',
    description: 'BPI Direct Debit',
    requiresRedirect: false,
  },
  {
    type: 'DIRECT_DEBIT',
    channelCode: DirectDebitChannelCode.UNIONBANK,
    label: 'UnionBank',
    icon: 'ubp',
    description: 'UnionBank Direct Debit',
    requiresRedirect: false,
  },
  {
    type: 'DIRECT_DEBIT',
    channelCode: DirectDebitChannelCode.RCBC,
    label: 'RCBC',
    icon: 'rcbc',
    description: 'RCBC Direct Debit',
    requiresRedirect: false,
  },
];

@Component({
  selector: 'app-payment-options',
  standalone: true,
  imports: [CommonModule, FormsModule, ButtonModule, ProgressSpinnerModule],
  templateUrl: './payment-options-page.html',
  styleUrls: ['./payment-options-page.scss'],
})
export class PaymentOptionsPage implements OnInit {
  private titleService = inject(Title);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private platformId = inject(PLATFORM_ID);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  private paymentMethodsApi = inject(PaymentMethodsApiService);

  readonly LINKABLE_CHANNELS = LINKABLE_CHANNELS;
  readonly PaymentMethodType = PaymentMethodType;

  // ── State ────────────────────────────────────────────────────────────────
  savedMethods = signal<CustomerPaymentMethodDto[]>([]);
  isLoading = signal(false);
  isLinking = signal(false);
  showAddModal = signal(false);
  selectedChannel = signal<PaymentChannel | null>(null);

  // Derived lists
  ewallets = computed(() => this.savedMethods().filter(m => m.type === PaymentMethodType.EWALLET));
  directDebits = computed(() =>
    this.savedMethods().filter(m => m.type === PaymentMethodType.DIRECT_DEBIT)
  );
  hasAny = computed(() => this.savedMethods().length > 0);

  // ── Lifecycle ─────────────────────────────────────────────────────────────
  ngOnInit(): void {
    this.titleService.setTitle('Payment Methods');
    this.loadMethods();

    // Handle Xendit return redirect status
    if (isPlatformBrowser(this.platformId)) {
      this.route.queryParams.subscribe(params => {
        const status = params['status'];
        if (status === 'success') {
          this.messageService.add({
            severity: 'success',
            summary: 'Payment Method Linked',
            detail: 'Your payment method was linked successfully.',
          });
          this.router.navigate([], { queryParams: {}, replaceUrl: true });
          this.loadMethods();
        } else if (status === 'failure') {
          this.messageService.add({
            severity: 'error',
            summary: 'Linking Failed',
            detail: 'The payment method could not be linked. Please try again.',
          });
          this.router.navigate([], { queryParams: {}, replaceUrl: true });
        } else if (status === 'cancel') {
          this.messageService.add({
            severity: 'info',
            summary: 'Linking Cancelled',
            detail: 'Payment method linking was cancelled.',
          });
          this.router.navigate([], { queryParams: {}, replaceUrl: true });
        }
      });
    }
  }

  // ── Data ───────────────────────────────────────────────────────���──────────
  loadMethods(): void {
    this.isLoading.set(true);
    this.paymentMethodsApi.index().subscribe({
      next: res => {
        this.savedMethods.set(res.data ?? []);
        this.isLoading.set(false);
      },
      error: () => {
        this.isLoading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Load Failed',
          detail: 'Unable to load your saved payment methods.',
        });
      },
    });
  }

  // ── Add flow ──────────────────────────────────────────────────────────────
  openAddModal(): void {
    this.selectedChannel.set(null);
    this.showAddModal.set(true);
  }

  closeAddModal(): void {
    this.showAddModal.set(false);
    this.selectedChannel.set(null);
  }

  selectChannel(ch: PaymentChannel): void {
    this.selectedChannel.set(ch);
  }

  /** Already linked channel codes so we can disable them in the picker */
  alreadyLinkedCodes = computed(() => new Set(this.savedMethods().map(m => m.channelCode ?? '')));

  isChannelAlreadyLinked(ch: PaymentChannel): boolean {
    return this.alreadyLinkedCodes().has(ch.channelCode);
  }

  linkMethod(): void {
    const ch = this.selectedChannel();
    if (!ch || this.isLinking()) return;

    this.isLinking.set(true);
    this.paymentMethodsApi.create({ type: ch.type, channelCode: ch.channelCode }).subscribe({
      next: res => {
        this.isLinking.set(false);
        this.closeAddModal();
        const method = res.data;

        console.log('[linkMethod] method:', method);
        console.log('[linkMethod] status:', method.status);
        console.log('[linkMethod] actions:', method.actions);
        console.log('[linkMethod] isPlatformBrowser:', isPlatformBrowser(this.platformId));

        if (method.status === 'ACTIVE') {
          this.messageService.add({
            severity: 'success',
            summary: 'Method Linked',
            detail: `${method.displayName} was linked successfully.`,
          });
          this.loadMethods();
          return;
        }

        // REQUIRES_ACTION — Xendit OAuth redirect (e-wallets)
        if (method.status === 'REQUIRES_ACTION' && method.actions?.length) {
          const action =
            method.actions.find((a: Record<string, unknown>) => a['urlType'] === 'WEB') ??
            method.actions[0];

          const url = action['url'] as string | undefined;

          if (url && isPlatformBrowser(this.platformId)) {
            window.location.href = url;
            return;
          }
        }

        // PENDING — direct-debit OTP
        if (method.status === 'PENDING' || method.status === 'REQUIRES_ACTION') {
          this.messageService.add({
            severity: 'info',
            summary: 'Authorization Required',
            detail: 'Enter the OTP sent to your registered account.',
          });
          this.router.navigate(['/account/payment/authorize', method.id]);
          return;
        }

        // Fallback — reload list
        this.loadMethods();
      },
      error: err => {
        this.isLinking.set(false);
        const msg = err?.error?.message || 'Failed to link payment method.';
        this.messageService.add({ severity: 'error', summary: 'Linking Failed', detail: msg });
      },
    });
  }

  // ── Per-method actions ────────────────────────────────────────────────────
  setAsDefault(method: CustomerPaymentMethodDto): void {
    if (method.isDefault) return;
    this.paymentMethodsApi.setDefault(method.id).subscribe({
      next: res => {
        // Optimistically update isDefault flags
        this.savedMethods.update(list =>
          list.map(m => ({ ...m, isDefault: m.id === res.data.id }))
        );
        this.messageService.add({
          severity: 'success',
          summary: 'Default Updated',
          detail: `${res.data.displayName} is now your default payment method.`,
        });
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Update Failed',
          detail: 'Unable to update your default payment method.',
        });
      },
    });
  }

  removeMethod(method: CustomerPaymentMethodDto): void {
    this.confirmationService.confirm({
      header: 'Remove Payment Method',
      message: `Remove ${method.displayName}${method.maskedAccount ? ' (' + method.maskedAccount + ')' : ''} from your saved methods?`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Remove',
      rejectLabel: 'Keep',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        this.paymentMethodsApi.expire(method.id).subscribe({
          next: () => {
            this.savedMethods.update(list => list.filter(m => m.id !== method.id));
            this.messageService.add({
              severity: 'success',
              summary: 'Removed',
              detail: `${method.displayName} was removed from your payment methods.`,
            });
          },
          error: () => {
            this.messageService.add({
              severity: 'error',
              summary: 'Removal Failed',
              detail: 'Unable to remove this payment method. Try again.',
            });
          },
        });
      },
    });
  }

  authorizeMethod(method: CustomerPaymentMethodDto): void {
    this.router.navigate(['/account/payment/authorize', method.id]);
  }

  // ── Helpers ───────────────────────────────────────────────────────────────
  getStatusLabel(status: string): string {
    const map: Record<string, string> = {
      ACTIVE: 'Active',
      PENDING: 'Pending Auth',
      REQUIRES_ACTION: 'Action Required',
      EXPIRED: 'Expired',
      FAILED: 'Failed',
      INACTIVE: 'Inactive',
    };
    return map[status] ?? status;
  }

  getStatusClass(status: string): string {
    if (status === 'ACTIVE') return 'status-active';
    if (status === 'PENDING' || status === 'REQUIRES_ACTION') return 'status-pending';
    return 'status-inactive';
  }

  getMethodIcon(method: CustomerPaymentMethodDto): string {
    return getPaymentMethodIcon(method.channelCode);
  }

  getChannelIcon(ch: PaymentChannel): string {
    return getPaymentMethodIcon(ch.icon);
  }

  trackById(_: number, item: CustomerPaymentMethodDto) {
    return item.id;
  }
}
