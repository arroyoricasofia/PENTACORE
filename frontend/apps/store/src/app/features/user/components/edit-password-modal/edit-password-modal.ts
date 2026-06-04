import {
  Component,
  EventEmitter,
  inject,
  Input,
  OnChanges,
  Output,
  SimpleChanges,
  signal,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { AuthService } from '../../../../core/services/auth-service';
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
import { ConfirmationService, MessageService } from 'primeng/api';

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
  loading = signal(false);

  private fb = inject(FormBuilder);
  private authService = inject(AuthService);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible']?.currentValue === true) {
      this.formSubmitted = false;
      this.form = this.fb.group(
        {
          password: ['', Validators.required],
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

  requestClose(): void {
    if (!this.form?.dirty) {
      this.onClose();
      return;
    }

    this.confirmationService.confirm({
      header: 'Discard Password Changes',
      message: 'Close this form and discard the password details you entered?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Discard',
      rejectLabel: 'Keep Editing',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => this.onClose(),
    });
  }

  onSubmit(): void {
    this.formSubmitted = true;
    if (this.form.invalid) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Password Details Incomplete',
        detail: 'Complete the required password fields before submitting.',
      });
      return;
    }

    this.loading.set(true);
    this.authService.changePassword(this.form.getRawValue()).subscribe({
      next: () => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Password has been changed successfully.',
        });
        this.passwordChanged.emit();
        this.onClose();
      },
      error: err => {
        this.loading.set(false);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail:
            err.error?.message || 'Failed to change password. Please check your current password.',
        });
        console.error('Password change failed', err);
      },
    });
  }
}
