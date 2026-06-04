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
import {
  ReactiveFormsModule,
  FormBuilder,
  FormGroup,
  Validators,
  AbstractControl,
  ValidationErrors,
} from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { CheckboxModule } from 'primeng/checkbox';
import { TooltipModule } from 'primeng/tooltip';
import { MessageService } from 'primeng/api';
export interface PaymentCard {
  id: string;
  brand: string;
  lastFour: string;
  expiry: string;
  isDefault: boolean;
}

export interface NewCardForm {
  cardNumber: string;
  cardholderName: string;
  expiry: string;
  cvv: string;
  setAsDefault: boolean;
}

function expiryValidator(control: AbstractControl): ValidationErrors | null {
  const val = control.value ?? '';
  const match = val.match(/^(0[1-9]|1[0-2])\/(\d{2})$/);
  if (!match) return { invalidExpiry: true };
  const year = 2000 + parseInt(match[2], 10);
  const month = parseInt(match[1], 10);
  const now = new Date();
  if (year < now.getFullYear() || (year === now.getFullYear() && month < now.getMonth() + 1)) {
    return { expiredCard: true };
  }
  return null;
}
@Component({
  selector: 'app-add-card-modal',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    DialogModule,
    ButtonModule,
    InputTextModule,
    CheckboxModule,
    TooltipModule,
  ],
  templateUrl: './add-card-modal.html',
  styleUrl: './add-card-modal.scss',
})
export class AddCardModal implements OnChanges {
  @Input() visible = false;
  @Input() editCard: PaymentCard | null = null;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() cardSaved = new EventEmitter<NewCardForm>();
  private fb = inject(FormBuilder);
  private messageService = inject(MessageService);

  form!: FormGroup;
  formSubmitted = false;

  get isEditMode(): boolean {
    return !!this.editCard;
  }
  get dialogTitle(): string {
    return this.isEditMode ? 'Edit Card Information' : 'Add Card Information';
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible']?.currentValue === true) {
      this.formSubmitted = false;
      this.form = this.fb.group({
        cardNumber: [
          this.isEditMode ? `**** **** **** ${this.editCard!.lastFour}` : '',
          [Validators.required, Validators.pattern(/^[\d\s]{19}$|^\*{4} \*{4} \*{4} \d{4}$/)],
        ],
        cardholderName: ['', [Validators.required, Validators.minLength(2)]],
        expiry: [
          this.isEditMode ? this.editCard!.expiry.replace('/', '/') : '',
          [Validators.required, expiryValidator],
        ],
        cvv: ['', [Validators.required, Validators.pattern(/^\d{3,4}$/)]],
        setAsDefault: [this.editCard?.isDefault ?? false],
      });
    }
  }

  // Auto-format card number as user types: 1234 5678 9012 3456
  onCardNumberInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    let val = input.value.replace(/\D/g, '').slice(0, 16);
    val = val.replace(/(.{4})/g, '$1 ').trim();
    this.form.get('cardNumber')!.setValue(val, { emitEvent: false });
    input.value = val;
  }

  // Auto-format expiry as MM/YY
  onExpiryInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    let val = input.value.replace(/\D/g, '').slice(0, 4);
    if (val.length >= 3) val = val.slice(0, 2) + '/' + val.slice(2);
    this.form.get('expiry')!.setValue(val, { emitEvent: false });
    input.value = val;
  }

  isInvalid(field: string): boolean {
    const c = this.form?.get(field);
    return !!(c && c.invalid && this.formSubmitted);
  }

  getError(field: string): string {
    const c = this.form?.get(field);
    if (!c || !c.errors || !this.formSubmitted) return '';
    if (c.errors['required']) return 'Please input the right value!';
    if (c.errors['minlength']) return 'Please input the right value!';
    if (c.errors['pattern']) return 'Please input the right value!';
    if (c.errors['invalidExpiry']) return 'Please input the right value!';
    if (c.errors['expiredCard']) return 'Card has expired.';
    return 'Please input the right value!';
  }

  onClose(): void {
    this.visibleChange.emit(false);
  }

  onSubmit(): void {
    this.formSubmitted = true;
    if (this.form.invalid) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Card Details Incomplete',
        detail: 'Complete the required card fields before saving.',
      });
      return;
    }
    this.cardSaved.emit(this.form.value as NewCardForm);
    this.onClose();
  }
}
