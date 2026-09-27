import {
  Component,
  OnInit,
  OnDestroy,
  input,
  output,
  signal,
  computed,
  inject,
  ChangeDetectorRef,
} from '@angular/core';
import { CommonModule, DecimalPipe } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { MessageService } from 'primeng/api';
import {
  CustomerOrder,
  PaymentChannel,
  PaymentDestination,
} from '@pentacore/models';

@Component({
  selector: 'app-order-payment-submission',
  standalone: true,
  imports: [CommonModule, ButtonModule, DecimalPipe],
  templateUrl: './order-payment-submission.html',
  styleUrl: './order-payment-submission.scss',
})
export class OrderPaymentSubmissionComponent implements OnInit, OnDestroy {
  private messageService = inject(MessageService);
  private cdr = inject(ChangeDetectorRef);

  order = input.required<CustomerOrder>();
  isPaymentResubmission = input<boolean>(false);
  resubmissionNote = input<string | null>(null);
  submittingProof = input<boolean>(false);
  initialChannel = input<'DIRECT_BANK' | 'OTHER_BANK' | 'CHEQUE' | null>(null);
  initialDestination = input<PaymentDestination | null>(null);

  submitProof = output<{
    file: File;
    channel: PaymentChannel;
    destination: PaymentDestination;
  }>();

  selectedChannelOption = signal<'DIRECT_BANK' | 'OTHER_BANK' | 'CHEQUE' | null>('DIRECT_BANK');
  selectedPaymentDestination = signal<PaymentDestination | null>(PaymentDestination.BDO);

  selectedProofFile = signal<File | null>(null);
  proofPreviewUrl = signal<string | null>(null);

  readonly PaymentChannel = PaymentChannel;
  readonly PaymentDestination = PaymentDestination;

  orderTotal = computed(() => Number(this.order()?.totalAmount || 0));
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

  resolvedPaymentChannel = computed<PaymentChannel | null>(() => {
    const opt = this.selectedChannelOption();
    if (!opt) return null;
    if (opt === 'DIRECT_BANK') return PaymentChannel.DIRECT_BANK;
    if (opt === 'CHEQUE') return PaymentChannel.CHEQUE;
    if (opt === 'OTHER_BANK') {
      return this.isOtherBankInstapay() ? PaymentChannel.INSTAPAY : PaymentChannel.PESONET;
    }
    return null;
  });

  destinationLogoUrl = computed(() => {
    const dest = this.selectedPaymentDestination();
    if (dest === PaymentDestination.BPI) return '/assets/BPI.svg';
    if (dest === PaymentDestination.BDO) return '/assets/BDO.svg';
    return null;
  });

  ngOnInit(): void {
    if (this.initialChannel()) {
      this.selectedChannelOption.set(this.initialChannel());
    }
    if (this.initialDestination()) {
      this.selectedPaymentDestination.set(this.initialDestination());
    }
  }

  ngOnDestroy(): void {
    const url = this.proofPreviewUrl();
    if (url) {
      URL.revokeObjectURL(url);
    }
  }

  onSelectProofFile(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const file = inputEl.files?.[0];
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
        detail: 'Image must be 5MB or smaller.',
      });
      return;
    }

    this.selectedProofFile.set(file);
    this.proofPreviewUrl.set(URL.createObjectURL(file));
    this.cdr.markForCheck();
  }

  clearProofFile(): void {
    const url = this.proofPreviewUrl();
    if (url) {
      URL.revokeObjectURL(url);
    }
    this.selectedProofFile.set(null);
    this.proofPreviewUrl.set(null);
    this.cdr.markForCheck();
  }

  onSubmit(): void {
    const file = this.selectedProofFile();
    const channel = this.resolvedPaymentChannel();
    const destination = this.selectedPaymentDestination();

    if (!file || !channel || !destination) {
      return;
    }

    this.submitProof.emit({
      file,
      channel,
      destination,
    });
  }
}
