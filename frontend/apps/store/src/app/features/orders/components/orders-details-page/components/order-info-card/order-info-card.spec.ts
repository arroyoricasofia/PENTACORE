import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CustomerOrder } from '@pentacore/models';
import { describe, it, expect, beforeEach } from 'vitest';
import { OrderInfoCardComponent } from './order-info-card';

describe('OrderInfoCardComponent', () => {
  let component: OrderInfoCardComponent;
  let fixture: ComponentFixture<OrderInfoCardComponent>;

  const mockOrder: CustomerOrder = {
    id: 'order-123',
    trackingId: 'TRK-554433',
    warehouse: {
      id: 'wh-1',
      name: 'Main Distribution Center',
      address: {
        street: '123 Warehouse Rd',
        cityMunicipality: 'Dasmarinas',
        province: 'Cavite',
      },
    },
  } as unknown as CustomerOrder;

  const mockTimeline = [
    { label: 'Placed on', value: '17 Sep 2026, 14:00:00' },
    { label: 'Packing on', value: '17 Sep 2026, 15:00:00' },
  ];

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrderInfoCardComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(OrderInfoCardComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('order', mockOrder);
    fixture.componentRef.setInput('timeline', mockTimeline);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render tracking ID and warehouse name', () => {
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('TRK-554433');
    expect(text).toContain('Main Distribution Center');
    expect(text).toContain('123 Warehouse Rd');
  });

  it('should render progress bar when totalReleasedQuantity > 0', () => {
    fixture.componentRef.setInput('totalReleasedQuantity', 5);
    fixture.componentRef.setInput('totalOrderedQuantity', 10);
    fixture.componentRef.setInput('totalRemainingQuantity', 5);
    fixture.componentRef.setInput('releasePercentage', 50);
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent;
    expect(text).toContain('5 / 10 Units (50%)');
    expect(text).toContain('5 left to deliver');
  });

  it('should render timeline entries', () => {
    const listItems = fixture.nativeElement.querySelectorAll('.timeline-list li');
    expect(listItems.length).toBe(2);
    expect(listItems[0].textContent).toContain('Placed on');
    expect(listItems[1].textContent).toContain('Packing on');
  });
});
