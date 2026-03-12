import { Component, OnInit, inject } from '@angular/core';
import { CommonModule, DatePipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { TextareaModule } from 'primeng/textarea';

interface AdjustmentDetailItem {
  id: string;
  productName: string;
  variant: string;
  sku: string;
  stockType: string;
  adjustment: number;
  unit: string;
  currentStock: number;
  updatedAmount: number;
}

interface AdjustmentAttachment {
  id: string;
  name: string;
  meta: string;
  type: 'image' | 'document' | 'order';
  orderId?: string;
}

interface AdjustmentOrder {
  id: string;
  warehouse: string;
  assistantAdmin: string;
  warehouseSupervisor: string;
  reasonForTransfer: string;
  requestDate: Date;
  status: 'pending' | 'approved' | 'rejected';
  actionedBy?: string;
  actionedAt?: Date;
  actionRemarks?: string;
  items: AdjustmentDetailItem[];
  attachments: AdjustmentAttachment[];
}

@Component({
  selector: 'app-adjustment-details',
  standalone: true,
  imports: [CommonModule, DatePipe, FormsModule, ButtonModule, TableModule, TextareaModule],
  templateUrl: './adjustment-details.html',
  styleUrl: './adjustment-details.scss',
})
export class AdjustmentDetails implements OnInit {
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  remarks = '';
  selectedAction: 'accept' | 'reject' | null = null;

  order: AdjustmentOrder = {
    id: 'ADJ-2025-4234',
    warehouse: 'Warehouse A',
    assistantAdmin: 'Warehouse Admin A',
    warehouseSupervisor: 'Warehouse Supervisor A',
    reasonForTransfer: 'text',
    requestDate: new Date('2025-12-20'),
    status: 'pending',
    items: [
      {
        id: '1',
        productName: 'Oak Marine Plywood',
        variant: '4 x 8 ft - Oak - 1/4 6mm',
        sku: 'MP01-4X8-OAK-6MM',
        stockType: 'Semi Damaged',
        adjustment: -1,
        unit: 'Pieces (pcs)',
        currentStock: 8,
        updatedAmount: 7,
      },
      {
        id: '2',
        productName: 'Oak Marine Plywood',
        variant: '4 x 8 ft - Oak - 1/4 6mm',
        sku: 'MP01-4X8-OAK-6MM',
        stockType: 'Usable Supply',
        adjustment: +1,
        unit: 'Pieces (pcs)',
        currentStock: 1500,
        updatedAmount: 1501,
      },
    ],
    attachments: [
      { id: '1', name: 'delacruz_payment.jpg', meta: '250 kb', type: 'image' },
      { id: '2', name: 'TO-2025-123', meta: 'Order ID:', type: 'document', orderId: 'TO-2025-123' },
      { id: '3', name: 'ORDER #1243', meta: 'Order ID:', type: 'order', orderId: 'ORDER #1243' },
      { id: '4', name: 'PO-2025-123', meta: 'Order ID:', type: 'document', orderId: 'PO-2025-123' },
    ],
  };

  get isPending(): boolean {
    return this.order.status === 'pending';
  }

  ngOnInit(): void {
    const id = this.route.snapshot.queryParamMap.get('id');
    const status = this.route.snapshot.queryParamMap.get('status') as
      | AdjustmentOrder['status']
      | null;

    if (id) {
      // TODO: load order by id from service
      console.log('Loading order:', id);
    }

    // Apply status from navigation — makes page read-only if already approved/rejected
    if (status) {
      this.order.status = status;
    }
  }

  getFileIcon(type: AdjustmentAttachment['type']): string {
    switch (type) {
      case 'image':
        return 'pi pi-image';
      case 'order':
        return 'pi pi-file-edit';
      default:
        return 'pi pi-file';
    }
  }

  onAccept(): void {
    this.selectedAction = 'accept';
  }
  onReject(): void {
    this.selectedAction = 'reject';
  }

  onConfirm(): void {
    const toastParam = this.selectedAction === 'accept' ? 'accepted' : 'rejected';
    this.router.navigate(['/adjustments'], {
      queryParams: {
        toast: toastParam,
        updatedId: this.order.id,
        updatedStatus: this.selectedAction === 'accept' ? 'approved' : 'cancelled',
      },
    });
  }

  onBack(): void {
    this.router.navigate(['/adjustments']);
  }
}
