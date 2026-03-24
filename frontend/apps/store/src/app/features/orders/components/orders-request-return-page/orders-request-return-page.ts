import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { CardModule } from 'primeng/card';
import { DividerModule } from 'primeng/divider';

@Component({
  selector: 'app-orders-request-return-page',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, CardModule, DividerModule],
  templateUrl: './orders-request-return-page.html',
  styleUrl: './orders-request-return-page.scss',
})
export class OrdersRequestReturnPage implements OnInit {
  private titleService = inject(Title);
  private fb = inject(FormBuilder);

  returnForm!: FormGroup;

  readonly UNIT_PRICE = 1170.0;
  readonly MAX_QTY = 10;

  replacementItem = {
    name: 'Dark Grey Melamine Laminated Marine Plywood',
    specs: "4' x 8', 18mm, Double Faced",
    price: 1900.0,
  };

  reasons = [
    { label: 'Damaged Item', value: 'damaged' },
    { label: 'Wrong Item Received', value: 'wrong' },
    { label: 'Item not as described', value: 'description' },
  ];

  ngOnInit(): void {
    this.titleService.setTitle('Request Return');
    this.returnForm = this.fb.group({
      requestType: ['Full Refund'],
      itemReceived: ['Yes'],
      refundQty: [5],
      replacementQty: [2],
      reason: [null, Validators.required],
      description: [''],
      imageFile: [null],
    });
  }

  get currentType(): string {
    return this.returnForm.get('requestType')?.value;
  }

  get refundAmount(): number {
    if (this.currentType === 'Full Refund') return 9750.0;
    return this.returnForm.get('refundQty')?.value * this.UNIT_PRICE;
  }

  get exchangeAmount(): number {
    return this.returnForm.get('replacementQty')?.value * this.replacementItem.price;
  }

  updateQty(controlName: string, delta: number) {
    const control = this.returnForm.get(controlName);
    const newVal = (control?.value || 0) + delta;
    if (newVal >= 1 && newVal <= this.MAX_QTY) {
      control?.setValue(newVal);
    }
  }

  onFileSelected(event: Event) {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (file) this.returnForm.patchValue({ imageFile: file });
  }

  submitRequest() {
    if (this.returnForm.valid) {
      console.log('Submitting:', this.returnForm.value);
    }
  }
}
