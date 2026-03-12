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

export type CashInMethod = 'maya_gcash' | 'bank_transfer' | 'credit_debit';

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
  @Output() cashInCompleted = new EventEmitter<{ amount: number; method: CashInMethod }>();

  private fb = inject(FormBuilder);
  private messageService = inject(MessageService);

  step: 1 | 2 = 1;
  amountForm!: FormGroup;
  formSubmitted = false;
  selectedMethod: CashInMethod | null = null;
  methodSubmitted = false;

  readonly MIN_AMOUNT = 2000;

  methods: { value: CashInMethod; label: string; icons: string[] }[] = [
    { value: 'maya_gcash', label: 'Maya/Gcash', icons: [] },
    {
      value: 'bank_transfer',
      label: 'Bank Transfer',
      icons: ['assets/icons/bdo.png', 'assets/icons/bpi.png', 'assets/icons/unionbank.png'],
    },
    {
      value: 'credit_debit',
      label: 'Credit/Debit Card',
      icons: ['assets/icons/card-mastercard.png', 'assets/icons/card-visa.png'],
    },
  ];

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible']?.currentValue === true) {
      this.step = 1;
      this.formSubmitted = false;
      this.methodSubmitted = false;
      this.selectedMethod = 'maya_gcash';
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
    if (!this.selectedMethod) return;

    this.messageService.add({
      severity: 'success',
      summary: 'Cash In Successful',
      detail: `₱${this.amount.toLocaleString('en', { minimumFractionDigits: 2 })} has been added to your wallet.`,
      life: 5000,
    });

    this.cashInCompleted.emit({ amount: this.amount, method: this.selectedMethod });
    this.visibleChange.emit(false);
  }

  onClose(): void {
    this.visibleChange.emit(false);
  }
}
