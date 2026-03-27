import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { SelectModule } from 'primeng/select';
import { CheckboxModule } from 'primeng/checkbox';
import { InputNumberModule } from 'primeng/inputnumber';
import { SplitButtonModule } from 'primeng/splitbutton';
import { ConfirmationService, MenuItem } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';

interface OrderInfo {
  customerName: string;
  orderNumber: string;
  orderDate: Date;
  phoneNumber: string;
  salesManager: string;
  barangayCity: string;
  companyName: string;
  address: string;
}

interface ReleaseHistoryItem {
  productName: string;
  variant: string;
  sku: string;
  quantity: number;
}

interface ReleaseHistory {
  releaseId: string;
  date: Date;
  releasedBy: string;
  items: ReleaseHistoryItem[];
  images: string[];
}

interface ReleasingItem {
  id: string;
  productName: string;
  variant: string;
  sku: string;
  available: number;
  totalUnits: number;
  releaseQuantity: number | null;
  selected: boolean;
}

interface ConfirmationItem {
  label: string;
  qty: string;
}

interface UploadedImage {
  preview: string;
  file: File;
}

interface Warehouse {
  name: string;
}
@Component({
  selector: 'app-releasing-details-page',
  imports: [
    CommonModule,
    DatePipe,
    FormsModule,
    ButtonModule,
    TagModule,
    SelectModule,
    CheckboxModule,
    InputNumberModule,
    SplitButtonModule,
    ConfirmDialogModule,
  ],
  providers: [ConfirmationService],
  templateUrl: './releasing-details-page.html',
  styleUrl: './releasing-details-page.scss',
})
export class ReleasingDetailsPage implements OnInit {
  private titleService = inject(Title);

  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private confirmationService = inject(ConfirmationService);

  orderId: string | null = null;
  isReadOnly = false;

  forReleaseStyle = {
    backgroundColor: '#dcfce7',
    color: '#15803d',
    border: '1.5px solid #86efac',
    borderRadius: '1rem',
    fontSize: '0.78rem',
    fontWeight: '500',
    padding: '0.25rem 0.75rem',
  };

  receiptMenuItems: MenuItem[] = [
    {
      label: 'Download',
      command: () => this.onDownloadReceipt(),
    },
    {
      label: 'Print',
      command: () => this.onPrintReceipt(),
    },
  ];

  warehouseOptions: Warehouse[] = [
    { name: 'Warehouse A' },
    { name: 'Warehouse B' },
    { name: 'Warehouse C' },
  ];
  selectedWarehouse: Warehouse = { name: 'Warehouse A' };
  selectedReceiptOption: MenuItem | null = null;

  order: OrderInfo = {
    customerName: 'Juan Dela Cruz',
    orderNumber: '4839',
    orderDate: new Date('2025-12-20'),
    phoneNumber: '09xxxxxxxx',
    salesManager: 'Agent1',
    barangayCity: 'Novaliches, Quezon City',
    companyName: 'ABC Company',
    address: '1024 Street',
  };

  releaseHistory: ReleaseHistory[] = [
    {
      releaseId: 'REL-2026-002',
      date: new Date('2026-01-05T13:16:00'),
      releasedBy: '',
      items: [
        {
          productName: 'Oak Marine Plywood',
          variant: 'Oak, 4x8 ft, 1/4 8mm',
          sku: 'MP01-4X8-OAK-6MM',
          quantity: 10,
        },
      ],
      images: ['', ''],
    },
  ];

  releasingItems: ReleasingItem[] = [
    {
      id: '1',
      productName: 'Oak Marine Plywood',
      variant: 'Oak, 4x8 ft, 1/4 8mm',
      sku: 'MP01-4X8-OAK-6MM',
      available: 200,
      totalUnits: 8,
      releaseQuantity: null,
      selected: true,
    },
    {
      id: '2',
      productName: 'Oak Marine Plywood',
      variant: 'Oak, 4x8 ft, 1/4 8mm',
      sku: 'MP01-4X8-OAK-6MM',
      available: 200,
      totalUnits: 8,
      releaseQuantity: null,
      selected: false,
    },
    {
      id: '3',
      productName: 'Oak Marine Plywood',
      variant: 'Oak, 4x8 ft, 1/4 8mm',
      sku: 'MP01-4X8-OAK-6MM',
      available: 200,
      totalUnits: 8,
      releaseQuantity: null,
      selected: false,
    },
  ];

  confirmationItems: ConfirmationItem[] = [
    { label: 'Oak Marine Plywood - Oak  |  4x8 ft  |  1/4 8mm', qty: '8 Units' },
    { label: 'Oak Edgeband - 1mm', qty: '40 Feet' },
  ];

  totalReleasing = '2 Items, 8 Units, 40 Feet';
  releaseImages: UploadedImage[] = [{ preview: '', file: new File([], '') }];

  ngOnInit(): void {
    this.titleService.setTitle('Releasing Details | Pentacore');
    this.orderId = this.route.snapshot.queryParamMap.get('id');
    this.isReadOnly = this.route.snapshot.queryParamMap.get('mode') === 'view';
    // TODO: fetch order details by this.orderId
  }

  onRemoveFromQueue(): void {
    console.log('Remove from queue');
  }

  onAddToReleaseQueue(): void {
    console.log('Add to release queue');
  }

  onDownloadReceipt(): void {
    console.log('Download receipt');
  }

  onPrintReceipt(): void {
    console.log('Print receipt');
  }

  selectAll(): void {
    this.releasingItems.forEach(item => (item.selected = true));
  }

  deselectAll(): void {
    this.releasingItems.forEach(item => (item.selected = false));
  }

  onItemSelectionChange(item: ReleasingItem): void {
    if (!item.selected) {
      item.releaseQuantity = null;
    }
  }

  onReleaseImageUpload(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (!input.files) return;
    Array.from(input.files).forEach(file => {
      this.releaseImages.push({ file, preview: URL.createObjectURL(file) });
    });
    input.value = '';
  }

  onCancel(): void {
    this.confirmationService.confirm({
      message: 'Are you sure you want to leave? Any unsaved changes will be lost.',
      header: 'Leave Page',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Leave',
      rejectLabel: 'Stay',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => this.router.navigate(['/releasing']),
    });
  }

  onConfirmRelease(): void {
    console.log('Confirm release');
  }

  onReceiptOptionSelect(event: { value: MenuItem }): void {
    if (event.value && event.value.command) {
      event.value.command({ originalEvent: new Event('select'), item: event.value });
      this.selectedReceiptOption = null; // Reset selection after command
    }
  }

  navigateToRelease(): void {
    if (this.isReadOnly) {
      this.router.navigate(['/releasing']);
      return;
    }
    this.confirmationService.confirm({
      message: 'Are you sure you want to leave? Any unsaved changes will be lost.',
      header: 'Leave Page',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Leave',
      rejectLabel: 'Stay',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => this.router.navigate(['/releasing']),
    });
  }
}
