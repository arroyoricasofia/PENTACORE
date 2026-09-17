import { Component, input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CustomerOrder, Delivery, DeliveryStatus, ReleaseForm } from '@pentacore/models';

export interface MilestoneStep {
  label: string;
  sublabel: string;
  status: 'completed' | 'active' | 'pending' | 'warning';
  icon: string;
}

@Component({
  selector: 'app-order-tracking-card',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './order-tracking-card.html',
  styleUrl: './order-tracking-card.scss',
})
export class OrderTrackingCardComponent {
  order = input.required<CustomerOrder>();
  isPickupOrder = input<boolean>(false);
  milestoneSteps = input<MilestoneStep[]>([]);
  deliveryStatusLabel = input<string>('Pending Fulfillment');
  courierInfo = input<string | null>(null);
  vehiclePlate = input<string | null>(null);
  deliveryRemarks = input<string | null>(null);
  latestDelivery = input<Delivery | null>(null);
  hasActiveDelivery = input<boolean>(false);
  releaseForms = input<ReleaseForm[]>([]);

  isCompleted = input<boolean>(false);
  isDelivered = input<boolean>(false);
  isInTransit = input<boolean>(false);
  isForPickup = input<boolean>(false);
  isForDelivery = input<boolean>(false);
  isPartiallyReadyForDelivery = input<boolean>(false);
  isDeliveryRescheduled = input<boolean>(false);
  isFailedTransit = input<boolean>(false);
  isPaymentResubmission = input<boolean>(false);

  protected readonly DeliveryStatus = DeliveryStatus;

  formatDate(dateStr: string): string {
    const date = new Date(dateStr);
    return date.toLocaleString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  }
}
