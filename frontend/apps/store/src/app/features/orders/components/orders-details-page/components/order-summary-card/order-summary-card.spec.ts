import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CustomerOrder } from '@pentacore/models';
import { vi } from 'vitest';
import { OrderSummaryCardComponent } from './order-summary-card';

describe('OrderSummaryCardComponent', () => {
  let component: OrderSummaryCardComponent;
  let fixture: ComponentFixture<OrderSummaryCardComponent>;

  const mockOrder: CustomerOrder = {
    id: 'order-123',
    trackingId: 'TRK-98765',
    customer: { name: 'Maria Santos' },
    customerEmail: 'maria@example.com',
    customerPhone: '+63 917 123 4567',
    shippingAddress: {
      street: '456 Acacia Ave',
      barangay: 'San Lorenzo',
      cityMunicipality: 'Makati',
      province: 'Metro Manila',
      postalCode: '1223',
      country: { name: 'Philippines' },
    },
    subtotal: 10000,
    discountTotal: 1000,
    vatAmount: 1080,
    shippingAmount: 500,
    totalAmount: 10580,
  } as unknown as CustomerOrder;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrderSummaryCardComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(OrderSummaryCardComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('order', mockOrder);
    fixture.componentRef.setInput('totalAmount', 10580);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render customer info and shipping address', () => {
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Maria Santos');
    expect(text).toContain('maria@example.com');
    expect(text).toContain('+63 917 123 4567');
    expect(text).toContain('456 Acacia Ave');
    expect(text).toContain('San Lorenzo');
    expect(text).toContain('Makati');
  });

  it('should render payment breakdown rows properly', () => {
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('10,000.00');
    expect(text).toContain('1,000.00');
    expect(text).toContain('1,080.00');
    expect(text).toContain('500.00');
    expect(text).toContain('10,580.00');
  });

  it('should emit requestRefund when refund button is clicked', () => {
    const emitSpy = vi.spyOn(component.requestRefund, 'emit');
    fixture.componentRef.setInput('showRefundReturn', true);
    fixture.detectChanges();

    component.onRequestRefund();
    expect(emitSpy).toHaveBeenCalled();
  });
});
