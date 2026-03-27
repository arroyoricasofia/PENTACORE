import { Title } from '@angular/platform-browser';
import { Component, EventEmitter, inject, Input, Output, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
export interface AddFundsPayload {
  date: Date;
  fundName: string;
  source: string;
  costType: string;
  minAmount: number;
  maxAmount: number;
}
@Component({
  selector: 'app-add-funds-modal',
  imports: [
    CommonModule,
    ReactiveFormsModule,
    DialogModule,
    ButtonModule,
    InputTextModule,
    SelectModule,
    DatePickerModule,
    InputNumberModule,
    InputGroupModule,
    InputGroupAddonModule,
  ],
  templateUrl: './add-funds-modal.html',
  styleUrl: './add-funds-modal.scss',
})
export class AddFundsModal implements OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Add Funds | Pentacore');
  }

  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() submitted = new EventEmitter<AddFundsPayload>();

  private fb = inject(FormBuilder);
  form: FormGroup = this.fb.group({
    date: [null, Validators.required],
    fundName: ['', [Validators.required, Validators.minLength(2)]],
    source: ['', Validators.required],
    costType: ['Price Range', Validators.required],
    minAmount: [null, [Validators.required, Validators.min(0.01)]],
    maxAmount: [null, [Validators.required, Validators.min(0.01)]],
  });
  formSubmitted = false;

  costTypes = [
    { label: 'Price Range', value: 'Price Range' },
    { label: 'Fixed Amount', value: 'Fixed Amount' },
    { label: 'Variable', value: 'Variable' },
  ];

  isInvalid(field: string): boolean {
    const control = this.form.get(field);
    return !!(control && control.invalid && this.formSubmitted);
  }

  getError(field: string): string {
    const control = this.form.get(field);
    if (!control || !control.errors || !this.formSubmitted) return '';
    if (control.errors['required']) return 'This field is required.';
    if (control.errors['minlength'])
      return `Minimum ${control.errors['minlength'].requiredLength} characters.`;
    if (control.errors['min']) return 'Amount must be greater than 0.';
    return '';
  }

  onClose(): void {
    this.visible = false;
    this.visibleChange.emit(false);
    this.formSubmitted = false;
    this.form.reset({ costType: 'Price Range' });
  }

  onSubmit(): void {
    this.formSubmitted = true;
    if (this.form.invalid) return;
    this.submitted.emit(this.form.value);
    this.onClose();
  }
}
