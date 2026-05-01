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
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { InputNumberModule } from 'primeng/inputnumber';
import { SelectModule } from 'primeng/select';
import { ConfirmationService, MessageService } from 'primeng/api';
import { UserProfile } from '../user-page/user-page';

@Component({
  selector: 'app-edit-profile-modal',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    DialogModule,
    ButtonModule,
    InputTextModule,
    TextareaModule,
    InputNumberModule,
    SelectModule,
  ],
  templateUrl: './edit-profile-modal.html',
  styleUrl: './edit-profile-modal.scss',
})
export class EditProfileModal implements OnChanges {
  @Input() visible = false;
  @Input() profile!: UserProfile;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() profileSaved = new EventEmitter<UserProfile>();

  form!: FormGroup;
  formSubmitted = false;

  cityOptions = ['Mandaluyong', 'Makati', 'Quezon City', 'Manila', 'Pasig'];
  provinceOptions = ['Metro Manila', 'Cebu', 'Davao', 'Laguna', 'Cavite'];

  private fb = inject(FormBuilder);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['visible']?.currentValue === true && this.profile) {
      this.formSubmitted = false;
      this.form = this.fb.group({
        fullName: [this.profile.fullName, [Validators.required, Validators.minLength(2)]],
        companyName: [this.profile.companyName, Validators.required],
        email: [this.profile.email, [Validators.required, Validators.email]],
        mobileNumber: [this.profile.mobileNumber, Validators.required],
        addressLine: [this.profile.addressLine, Validators.required],
        city: [this.profile.city, Validators.required],
        province: [this.profile.province, Validators.required],
      });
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
    if (c.errors['minlength']) return `Minimum ${c.errors['minlength'].requiredLength} characters.`;
    if (c.errors['email']) return 'Enter a valid email address.';
    return '';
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
      header: 'Discard Profile Changes',
      message: 'Close this form and discard your unsaved profile changes?',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Discard',
      rejectLabel: 'Keep Editing',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => this.onClose(),
    });
  }

  onSave(): void {
    this.formSubmitted = true;
    if (this.form.invalid) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Profile Incomplete',
        detail: 'Complete the required profile fields before saving your changes.',
      });
      return;
    }
    this.profileSaved.emit(this.form.value as UserProfile);
    this.onClose();
  }
}
