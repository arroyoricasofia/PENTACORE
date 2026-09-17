import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CustomerOrder } from '@pentacore/models';
import { describe, it, expect, beforeEach } from 'vitest';
import { OrderTrackingCardComponent, MilestoneStep } from './order-tracking-card';

describe('OrderTrackingCardComponent', () => {
  let component: OrderTrackingCardComponent;
  let fixture: ComponentFixture<OrderTrackingCardComponent>;

  const mockOrder: CustomerOrder = {
    id: 'order-123',
    trackingId: 'TRK-98765',
    status: 'IN_TRANSIT',
    warehouse: { id: 'wh-1', name: 'Main Distribution Center' },
  } as unknown as CustomerOrder;

  const mockMilestoneSteps: MilestoneStep[] = [
    { label: 'Order Placed', sublabel: 'Order registered', status: 'completed', icon: 'pi pi-shopping-bag' },
    { label: 'Payment', sublabel: 'Payment verified', status: 'completed', icon: 'pi pi-credit-card' },
    { label: 'Packing', sublabel: 'Packed & released', status: 'completed', icon: 'pi pi-box' },
    { label: 'Out for Delivery', sublabel: 'Please be on standby', status: 'active', icon: 'pi pi-truck' },
    { label: 'Delivered', sublabel: 'Pending receipt confirmation', status: 'pending', icon: 'pi pi-check-circle' },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrderTrackingCardComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(OrderTrackingCardComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('order', mockOrder);
    fixture.componentRef.setInput('milestoneSteps', mockMilestoneSteps);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render delivery tracking header for delivery order', () => {
    fixture.componentRef.setInput('isPickupOrder', false);
    fixture.detectChanges();

    const titleEl = fixture.nativeElement.querySelector('.tracking-title');
    expect(titleEl?.textContent).toContain('Delivery Tracking');
  });

  it('should render warehouse pickup header for pickup order', () => {
    fixture.componentRef.setInput('isPickupOrder', true);
    fixture.detectChanges();

    const titleEl = fixture.nativeElement.querySelector('.tracking-title');
    expect(titleEl?.textContent).toContain('Warehouse Pickup Tracking');
  });

  it('should display driver and vehicle plate when available', () => {
    fixture.componentRef.setInput('isPickupOrder', false);
    fixture.componentRef.setInput('hasActiveDelivery', true);
    fixture.componentRef.setInput('courierInfo', 'Juan dela Cruz');
    fixture.componentRef.setInput('vehiclePlate', 'ABC 1234');
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Juan dela Cruz');
    expect(text).toContain('ABC 1234');
  });

  it('should render milestone steps properly', () => {
    const nodes = fixture.nativeElement.querySelectorAll('.stepper-node');
    expect(nodes.length).toBe(5);

    const activeNode = fixture.nativeElement.querySelector('.node-active');
    expect(activeNode?.textContent).toContain('Out for Delivery');
  });

  it('should format dates properly', () => {
    const formatted = component.formatDate('2026-09-17T08:30:00Z');
    expect(formatted).toBeTruthy();
  });
});
