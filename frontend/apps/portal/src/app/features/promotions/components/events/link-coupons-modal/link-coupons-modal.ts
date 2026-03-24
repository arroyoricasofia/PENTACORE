import { Title } from '@angular/platform-browser';
import { Component, EventEmitter, Input, Output, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { InputTextModule } from 'primeng/inputtext';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';

export interface Coupon {
  code: string;
  type: string;
  value: string;
  expiry: string;
  currentEvent: string;
  status: 'Active' | 'Disabled';
}

type FilterTab = 'All' | 'Already Linked' | 'Unlinked';

@Component({
  selector: 'app-link-coupons-modal',
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    ButtonModule,
    CheckboxModule,
    InputTextModule,
    IconFieldModule,
    InputIconModule,
  ],
  templateUrl: './link-coupons-modal.html',
  styleUrl: './link-coupons-modal.scss',
})
export class LinkCouponsModal implements OnInit {
  private titleService = inject(Title);

  @Input() visible = false;
  @Input() linkedCouponCodes: string[] = [];
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() couponsLinked = new EventEmitter<Coupon[]>();

  searchQuery = '';
  activeTab: FilterTab = 'All';
  tabs: FilterTab[] = ['All', 'Already Linked', 'Unlinked'];

  selectedCodes: string[] = [];
  selectAll = false;

  allCoupons: Coupon[] = [
    {
      code: 'MARINE10',
      type: 'Percentage Discount',
      value: '10%',
      expiry: '2025-12-25',
      currentEvent: 'None',
      status: 'Active',
    },
    {
      code: 'MARINE20',
      type: 'Fixed Amount Discount',
      value: '₱500',
      expiry: '2025-12-25',
      currentEvent: 'Christmas Sale',
      status: 'Active',
    },
    {
      code: 'PLYWOOD15',
      type: 'Percentage Discount',
      value: '15%',
      expiry: '2025-12-25',
      currentEvent: 'Christmas Sale',
      status: 'Disabled',
    },
    {
      code: 'NEWUSER',
      type: 'Fixed Amount Discount',
      value: '₱300',
      expiry: '2025-12-25',
      currentEvent: 'Christmas Sale',
      status: 'Disabled',
    },
  ];

  get filteredCoupons(): Coupon[] {
    let list = this.allCoupons;

    if (this.activeTab === 'Already Linked') {
      list = list.filter(c => this.linkedCouponCodes.includes(c.code));
    } else if (this.activeTab === 'Unlinked') {
      list = list.filter(c => !this.linkedCouponCodes.includes(c.code));
    }

    if (this.searchQuery.trim()) {
      const q = this.searchQuery.toLowerCase();
      list = list.filter(
        c =>
          c.code.toLowerCase().includes(q) ||
          c.type.toLowerCase().includes(q) ||
          c.currentEvent.toLowerCase().includes(q)
      );
    }

    return list;
  }

  ngOnInit(): void {
    this.titleService.setTitle('Link Coupons | Pentacore');
    this.selectedCodes = [...this.linkedCouponCodes];
  }

  onTabChange(tab: FilterTab): void {
    this.activeTab = tab;
    this.selectAll = false;
  }

  onSelectAllChange(): void {
    if (this.selectAll) {
      const newCodes = this.filteredCoupons.map(c => c.code);
      this.selectedCodes = [...new Set([...this.selectedCodes, ...newCodes])];
    } else {
      const visibleCodes = this.filteredCoupons.map(c => c.code);
      this.selectedCodes = this.selectedCodes.filter(code => !visibleCodes.includes(code));
    }
  }

  onRowCheckChange(): void {
    const visibleCodes = this.filteredCoupons.map(c => c.code);
    this.selectAll = visibleCodes.every(code => this.selectedCodes.includes(code));
  }

  isSelected(code: string): boolean {
    return this.selectedCodes.includes(code);
  }

  toggleRow(code: string): void {
    if (this.isSelected(code)) {
      this.selectedCodes = this.selectedCodes.filter(c => c !== code);
    } else {
      this.selectedCodes = [...this.selectedCodes, code];
    }
    this.onRowCheckChange();
  }

  onAddToEvent(): void {
    const selected = this.allCoupons.filter(c => this.selectedCodes.includes(c.code));
    this.couponsLinked.emit(selected);
    this.onClose();
  }

  onClose(): void {
    this.visible = false;
    this.visibleChange.emit(false);
    this.searchQuery = '';
    this.activeTab = 'All';
    this.selectAll = false;
  }
}
