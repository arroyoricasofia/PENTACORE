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
import { PasswordModule } from 'primeng/password';

function passwordMatchValidator(group: AbstractControl): ValidationErrors | null {
  const newPw = group.get('newPassword')?.value;
  const confirm = group.get('confirmPassword')?.value;
  return newPw && confirm && newPw !== confirm ? { passwordMismatch: true } : null;
}

@Component({
  selector: 'app-edit-password-modal',
  imports: [CommonModule, ReactiveFormsModule, DialogModule, ButtonModule, PasswordModule],
  templateUrl: './edit-password-modal.html',
  styleUrl: './edit-password-modal.scss',
})
export class EditPasswordModal implements OnChanges {
  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() passwordChanged = new EventEmitter<void>();

  form!: FormGroup;
  formSubmitted = false;

  private fb = inject(FormBuilder);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible']?.currentValue === true) {
      this.formSubmitted = false;
      this.form = this.fb.group(
        {
          currentPassword: ['', Validators.required],
          newPassword: ['', [Validators.required, Validators.minLength(8)]],
          confirmPassword: ['', Validators.required],
        },
        { validators: passwordMatchValidator }
      );
    }
  }

  isInvalid(field: string): boolean {
    const c = this.form?.get(field);
    return !!(c && c.invalid && this.formSubmitted);
  }

  getError(field: string): string {
    const c = this.form?.get(field);
    if (!c || !c.errors || !this.formSubmitted) return '';
    if (c.errors['required']) return 'This field is required.';
    if (c.errors['minlength']) return 'Password must be at least 8 characters.';
    return '';
  }

  get mismatchError(): boolean {
    return !!(this.form?.errors?.['passwordMismatch'] && this.formSubmitted);
  }

  onClose(): void {
    this.visibleChange.emit(false);
  }

  onSubmit(): void {
    this.formSubmitted = true;
    if (this.form.invalid) return;
    console.log('Password changed');
    this.passwordChanged.emit();
    this.onClose();
  }
}
