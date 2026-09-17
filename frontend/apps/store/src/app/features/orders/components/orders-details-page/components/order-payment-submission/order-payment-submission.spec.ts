import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CustomerOrder, PaymentChannel, PaymentDestination } from '@pentacore/models';
import { MessageService } from 'primeng/api';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { OrderPaymentSubmissionComponent } from './order-payment-submission';

describe('OrderPaymentSubmissionComponent', () => {
  let component: OrderPaymentSubmissionComponent;
  let fixture: ComponentFixture<OrderPaymentSubmissionComponent>;

  const mockMessageService = {
    add: vi.fn(),
  };

  const mockOrder: CustomerOrder = {
    id: 'order-123',
    trackingId: 'TRK-98765',
    totalAmount: 25000,
    status: 'PENDING_PAYMENT',
  } as unknown as CustomerOrder;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrderPaymentSubmissionComponent],
      providers: [{ provide: MessageService, useValue: mockMessageService }],
    }).compileComponents();

    fixture = TestBed.createComponent(OrderPaymentSubmissionComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('order', mockOrder);
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should compute isOtherBankInstapay true for order <= 50,000', () => {
    expect(component.isOtherBankInstapay()).toBe(true);
  });

  it('should compute isOtherBankInstapay false for order > 50,000', () => {
    fixture.componentRef.setInput('order', {
      ...mockOrder,
      totalAmount: 75000,
    } as unknown as CustomerOrder);
    fixture.detectChanges();

    expect(component.isOtherBankInstapay()).toBe(false);
  });

  it('should update selectedChannelOption on click', () => {
    component.selectedChannelOption.set('OTHER_BANK');
    fixture.detectChanges();

    expect(component.selectedChannelOption()).toBe('OTHER_BANK');
    expect(component.resolvedPaymentChannel()).toBe(PaymentChannel.INSTAPAY);
  });

  it('should emit submitProof when onSubmit is called with valid data', () => {
    const emitSpy = vi.spyOn(component.submitProof, 'emit');

    const testFile = new File(['dummy content'], 'receipt.png', { type: 'image/png' });
    component.selectedProofFile.set(testFile);
    component.selectedChannelOption.set('DIRECT_BANK');
    component.selectedPaymentDestination.set(PaymentDestination.BPI);
    fixture.detectChanges();

    component.onSubmit();

    expect(emitSpy).toHaveBeenCalledWith({
      file: testFile,
      channel: PaymentChannel.DIRECT_BANK,
      destination: PaymentDestination.BPI,
    });
  });

  it('should reject file exceeding size limit', () => {
    const largeFile = new File([new ArrayBuffer(6 * 1024 * 1024)], 'large.jpg', {
      type: 'image/jpeg',
    });
    const event = {
      target: {
        files: [largeFile],
      },
    } as unknown as Event;

    component.onSelectProofFile(event);

    expect(mockMessageService.add).toHaveBeenCalledWith(
      expect.objectContaining({
        severity: 'warn',
        summary: 'File Too Large',
      })
    );
    expect(component.selectedProofFile()).toBeNull();
  });
});
