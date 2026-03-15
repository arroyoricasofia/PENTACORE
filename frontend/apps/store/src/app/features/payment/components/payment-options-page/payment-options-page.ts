import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Title } from '@angular/platform-browser';
import { BadgeModule } from 'primeng/badge';
import { ButtonModule } from 'primeng/button';

export interface PaymentCard {
  id: string;
  brand: string;
  lastFour: string;
  expiry: string;
  isDefault: boolean;
  logoUrl: string;
}

@Component({
  selector: 'app-payment-options',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, BadgeModule, ButtonModule],
  templateUrl: './payment-options-page.html',
  styleUrls: ['./payment-options-page.scss'],
})
export class PaymentOptionsPage implements OnInit {
  private titleService = inject(Title);
  private fb = inject(FormBuilder);

  showModal = false;
  editingCardId: string | null = null;

  cardForm: FormGroup = this.fb.group({
    cardNumber: ['', [Validators.required, Validators.pattern('^[0-9]{16}$')]],
    cardholderName: ['', Validators.required],
    expiry: ['', [Validators.required, Validators.pattern('^(0[1-9]|1[0-2])/([0-9]{2})$')]], // ✅ Fix 2: removed unnecessary \/
    cvv: ['', [Validators.required, Validators.pattern('^[0-9]{3,4}$')]],
    isDefault: [false],
  });

  // Constructor removed entirely — no longer needed

  get f() {
    return this.cardForm.controls;
  }

  toggleModal(val: boolean, card?: PaymentCard) {
    this.showModal = val;
    if (val) {
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';

      if (card) {
        this.editingCardId = card.id;
        this.cardForm.patchValue({
          cardNumber: '000000000000' + card.lastFour,
          cardholderName: 'User Name',
          expiry: card.expiry,
          isDefault: card.isDefault,
        });
      } else {
        this.editingCardId = null;
        this.cardForm.reset({ isDefault: false });
      }
    } else {
      document.documentElement.style.overflow = 'auto';
      document.body.style.overflow = 'auto';
    }
  }

  makeDefault(id: string) {
    this.cards.forEach(c => (c.isDefault = c.id === id));
  }

  remove(id: string) {
    this.cards = this.cards.filter(c => c.id !== id);
  }

  onSave() {
    if (this.cardForm.invalid) {
      this.cardForm.markAllAsTouched();
      return;
    }

    const val = this.cardForm.value;
    if (this.editingCardId) {
      const idx = this.cards.findIndex(c => c.id === this.editingCardId);
      this.cards[idx] = {
        ...this.cards[idx],
        lastFour: val.cardNumber.slice(-4),
        expiry: val.expiry,
        isDefault: val.isDefault,
      };
    } else {
      const newCard: PaymentCard = {
        id: Date.now().toString(),
        brand: 'Generic',
        lastFour: val.cardNumber.slice(-4),
        expiry: val.expiry,
        isDefault: val.isDefault,
        logoUrl: 'https://upload.wikimedia.org/wikipedia/commons/b/b7/Credit-card-bare.svg',
      };
      this.cards.push(newCard);
    }

    if (val.isDefault) {
      const currentId = this.editingCardId || this.cards[this.cards.length - 1].id;
      this.cards.forEach(c => {
        if (c.id !== currentId) c.isDefault = false;
      });
    }

    this.toggleModal(false);
  }

  cards: PaymentCard[] = [
    /* unchanged */
  ];

  ngOnInit() {
    this.titleService.setTitle('Payment Options');
  }
}
