import { Component, inject, OnInit } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { InputNumberModule } from 'primeng/inputnumber';
import { InputTextModule } from 'primeng/inputtext';
import { SelectModule } from 'primeng/select';
import { DatePickerModule } from 'primeng/datepicker';

interface OrderInfo {
  orderId: string;
  source: string;
  expectedArrival: Date;
  itemCount: number;
  unitCount: number;
  type: 'PO' | 'TO';
}

interface VerificationItem {
  id: string;
  productName: string;
  variant: string;
  sku: string;
  expected: number;
  received: number;
  damaged: number;
  semiDamaged: number;
}

interface Totals {
  expected: number;
  received: number;
  damaged: number;
  semiDamaged: number;
  usableStock: number;
}

interface Confirmation {
  arrivalDate: Date | null;
  verificationDate: Date | null;
  assistantAdmin: string;
  warehouseSupervisor: string;
  notes: string;
}

@Component({
  selector: 'app-receiving-details-page',
  standalone: true,
  imports: [
    CommonModule,
    DatePipe,
    FormsModule,
    ButtonModule,
    InputNumberModule,
    InputTextModule,
    SelectModule,
    DatePickerModule,
  ],
  templateUrl: './receiving-details-page.html',
  styleUrl: './receiving-details-page.scss',
})
export class ReceivingDetailsPage implements OnInit {
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  orderId: string | null = null;
  isPurchaseOrder = true;
  isViewOnly = false;

  // tracks whether user has tried to submit
  submitted = false;

  order: OrderInfo = {
    orderId: 'PO-2025-4234',
    source: 'China',
    expectedArrival: new Date('2025-12-20'),
    itemCount: 12,
    unitCount: 145,
    type: 'PO',
  };

  items: VerificationItem[] = [
    {
      id: '1',
      productName: 'Oak Marine Plywood',
      variant: '4 x 8 ft - Oak - 1/4 6mm',
      sku: 'MP01-4XB-OAK-6MM',
      expected: 50,
      received: 48,
      damaged: 2,
      semiDamaged: 3,
    },
    {
      id: '2',
      productName: 'Oak Marine Plywood',
      variant: '4 x 8 ft - Oak - 1/4 6mm',
      sku: 'MP01-4XB-OAK-6MM',
      expected: 50,
      received: 52,
      damaged: 2,
      semiDamaged: 3,
    },
    {
      id: '3',
      productName: 'Oak Marine Plywood',
      variant: '4 x 8 ft - Oak - 1/4 6mm',
      sku: 'MP01-4XB-OAK-6MM',
      expected: 50,
      received: 50,
      damaged: 2,
      semiDamaged: 3,
    },
  ];

  totals: Totals = {
    expected: 0,
    received: 0,
    damaged: 0,
    semiDamaged: 0,
    usableStock: 0,
  };

  discrepancies: string[] = [];

  confirmation: Confirmation = {
    arrivalDate: null,
    verificationDate: null,
    assistantAdmin: '',
    warehouseSupervisor: '',
    notes: '',
  };

  adminOptions = [
    { label: 'Agent 1', value: 'agent1' },
    { label: 'Agent 2', value: 'agent2' },
    { label: 'Agent 3', value: 'agent3' },
  ];

  supervisorOptions = [
    { label: 'Supervisor 1', value: 'supervisor1' },
    { label: 'Supervisor 2', value: 'supervisor2' },
    { label: 'Supervisor 3', value: 'supervisor3' },
  ];

  // ── Validation ─────────────────────────────────────────────

  get isConfirmationValid(): boolean {
    const c = this.confirmation;
    return !!(c.arrivalDate && c.verificationDate && c.assistantAdmin && c.warehouseSupervisor);
  }

  isFieldInvalid(field: keyof Confirmation): boolean {
    if (!this.submitted) return false;
    const val = this.confirmation[field];
    return !val;
  }

  // ── Lifecycle ──────────────────────────────────────────────

  ngOnInit(): void {
    this.orderId = this.route.snapshot.queryParamMap.get('id');
    this.isViewOnly = this.route.snapshot.queryParamMap.get('view') === 'true';

    if (this.orderId) {
      this.isPurchaseOrder = this.orderId.startsWith('1') || true;
    }

    this.recalcTotals();
  }

  // ── Table helpers ──────────────────────────────────────────

  getDifference(item: VerificationItem): string {
    const diff = item.received - item.expected;
    if (diff > 0) return `+${diff}`;
    if (diff < 0) return `${diff}`;
    return '0';
  }

  getDiffClass(item: VerificationItem): string {
    const diff = item.received - item.expected;
    if (diff > 0) return 'diffPositive';
    if (diff < 0) return 'diffNegative';
    return 'diffZero';
  }

  getRowClass(item: VerificationItem): string {
    const diff = item.received - item.expected;
    if (diff < 0) return 'rowShortage';
    if (diff > 0) return 'rowExcess';
    return '';
  }

  onReceivedChange(): void {
    this.recalcTotals();
  }

  recalcTotals(): void {
    this.totals.expected = this.items.reduce((s, i) => s + i.expected, 0);
    this.totals.received = this.items.reduce((s, i) => s + i.received, 0);
    this.totals.damaged = this.items.reduce((s, i) => s + i.damaged, 0);
    this.totals.semiDamaged = this.items.reduce((s, i) => s + i.semiDamaged, 0);
    this.totals.usableStock = this.totals.received - this.totals.damaged - this.totals.semiDamaged;
    this.buildDiscrepancies();
  }

  buildDiscrepancies(): void {
    const msgs: string[] = [];
    this.items.forEach(item => {
      const diff = item.received - item.expected;
      if (diff < 0)
        msgs.push(
          `${item.productName} ${item.variant} — ${Math.abs(diff)} units short of expected quantity`
        );
      else if (diff > 0)
        msgs.push(`${item.productName} ${item.variant} — ${diff} units above expected quantity`);
    });
    if (this.totals.damaged > 0)
      msgs.push(`Total of ${this.totals.damaged} units marked as damaged`);
    if (this.totals.semiDamaged > 0)
      msgs.push(`Total of ${this.totals.semiDamaged} units marked as semi damaged`);
    this.discrepancies = msgs;
  }

  // ── Actions ────────────────────────────────────────────────

  onCancel(): void {
    this.router.navigate(['/receiving']);
  }

  onSave(): void {
    console.log('Save draft');
  }

  onConfirm(): void {
    this.submitted = true;
    if (!this.isConfirmationValid) return;

    console.log(this.isPurchaseOrder ? 'Confirm Order' : 'Confirm Transfer');
    this.router.navigate(['/receiving'], {
      queryParams: { toast: this.isPurchaseOrder ? 'order-confirmed' : 'transfer-confirmed' },
    });
  }

  navigateToReceive(): void {
    this.router.navigate(['/receiving']);
  }
}
