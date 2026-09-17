import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CustomerOrderItem } from '@pentacore/models';
import { describe, it, expect, beforeEach } from 'vitest';
import { OrderItemCardComponent } from './order-item-card';

describe('OrderItemCardComponent', () => {
  let component: OrderItemCardComponent;
  let fixture: ComponentFixture<OrderItemCardComponent>;

  const mockItem: CustomerOrderItem = {
    id: 'item-1',
    quantity: 10,
    unitPrice: 1500,
    totalAmount: 15000,
    releasedQuantity: 4,
    variation: {
      id: 'var-1',
      name: 'Blue / Large',
      srp: 1500,
      product: {
        id: 'prod-1',
        name: 'Industrial Cement 50kg',
        measurement: {
          name: 'bag',
          abbreviation: 'bg',
          pluralName: 'bags',
        },
      },
      attributeValues: [
        {
          id: 'attr-1',
          value: '50kg',
          attribute: { name: 'Weight' },
        },
      ],
    },
  } as unknown as CustomerOrderItem;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrderItemCardComponent],
    }).compileComponents();

    fixture = TestBed.createComponent(OrderItemCardComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('item', mockItem);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should render product name and formatted price', () => {
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Industrial Cement 50kg');
    expect(text).toContain('15,000.00');
  });

  it('should render variant label', () => {
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Blue / Large');
  });

  it('should compute partial release state correctly', () => {
    expect(component.isItemPartiallyReleased(mockItem)).toBe(true);
    expect(component.isItemFullyReleased(mockItem)).toBe(false);
    expect(component.getItemRemainingQty(mockItem)).toBe(6);
  });

  it('should compute fully released state correctly', () => {
    const fullyReleasedItem = {
      ...mockItem,
      releasedQuantity: 10,
    } as unknown as CustomerOrderItem;

    expect(component.isItemFullyReleased(fullyReleasedItem)).toBe(true);
    expect(component.isItemPartiallyReleased(fullyReleasedItem)).toBe(false);
    expect(component.getItemRemainingQty(fullyReleasedItem)).toBe(0);
  });
});
