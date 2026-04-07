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
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { WalletApiService } from '../../services/wallet-api';
import { EWalletChannelCode } from '@pentacore/models';

@Component({
  selector: 'app-wallet-cash-in-page',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    DialogModule,
    ButtonModule,
    InputNumberModule,
    ToastModule,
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
  private walletApi = inject(WalletApiService);

  step: 1 | 2 = 1;
  amountForm!: FormGroup;
  formSubmitted = false;
  selectedChannel: EWalletChannelCode | null = null;
  methodSubmitted = false;
  submitting = false;

  readonly MIN_AMOUNT = 100;

  channels: { value: EWalletChannelCode; label: string }[] = [
    { value: EWalletChannelCode.GCASH, label: 'GCash' },
    { value: EWalletChannelCode.MAYA, label: 'Maya' },
    { value: EWalletChannelCode.GRABPAY, label: 'GrabPay' },
    { value: EWalletChannelCode.SHOPEEPAY, label: 'ShopeePay' },
  ];

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible']?.currentValue === true) {
      this.step = 1;
      this.formSubmitted = false;
      this.methodSubmitted = false;
      this.submitting = false;
      this.selectedChannel = EWalletChannelCode.GCASH;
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
    if (this.amountForm.invalid) return;
    this.step = 2;
  }

  onBack(): void {
    this.step = 1;
    this.methodSubmitted = false;
  }

  onCashIn(): void {
    this.methodSubmitted = true;
    if (!this.selectedChannel) return;

    this.submitting = true;

    this.walletApi.topUp(this.amount, this.selectedChannel).subscribe({
      next: (res) => {
        this.submitting = false;

        const redirectUrl = res.actions?.find((a) => a.urlType === 'WEB' || a.urlType === 'MOBILE' || a.urlType === 'DEEPLINK')?.url;

        if (redirectUrl) {
          window.location.href = redirectUrl;
        } else {
          this.messageService.add({
            severity: 'success',
            summary: 'Top-up Initiated',
            detail: 'Your top-up request has been submitted.',
            life: 5000,
          });
          this.cashInCompleted.emit();
          this.visibleChange.emit(false);
        }
      },
      error: () => {
        this.submitting = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Top-up Failed',
          detail: 'Something went wrong. Please try again.',
          life: 5000,
        });
      },
    });
  }

  onClose(): void {
    this.visibleChange.emit(false);
  }
}
