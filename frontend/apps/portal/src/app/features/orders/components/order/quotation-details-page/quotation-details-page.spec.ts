import { ComponentFixture, TestBed } from '@angular/core/testing';

import { QuotationDetailsPage, QuotationDetail } from './quotation-details-page';
import { provideRouter, ActivatedRoute, Router } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { QuotationsApiService } from '../../../services/quotations-api';
import { CustomerOrdersApiService } from '../../../services/customer-orders-api';
import { RefundsApiService } from '../../../../requests/services/refunds-api.service';
import { ConfirmationService, MessageService } from 'primeng/api';
import { FileSelectEvent } from 'primeng/fileupload';
import {
  PaymentApprovalStatus,
  PaymentChannel,
  PaymentDestination,
  PermissionAction,
} from '@pentacore/models';
import { of } from 'rxjs';
import { vi } from 'vitest';

describe('QuotationDetailsPage', () => {
  let component: QuotationDetailsPage;
  let fixture: ComponentFixture<QuotationDetailsPage>;

  beforeEach(async () => {
    const mockActivatedRoute = {
      snapshot: {
        paramMap: {
          get: () => 'test-id',
        },
        queryParamMap: {
          get: () => null,
        },
      },
    };

    const mockQuotationsApi = {
      get: () => of({}),
      confirm: () => of({}),
    };

    const mockOrdersApi = {
      update: () => of({}),
      get: () => of({}),
    };

    const mockRefundsApi = {
      uploadImage: (_file: File) =>
        of({ url: '/uploads/test.png', fileId: 'file-123', isVideo: false }),
      create: (_payload: unknown) => of({ data: { id: 99 } }),
    };

    await TestBed.configureTestingModule({
      imports: [QuotationDetailsPage],
      providers: [
        provideRouter([]),
        provideAnimationsAsync('noop'),
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        { provide: QuotationsApiService, useValue: mockQuotationsApi },
        { provide: CustomerOrdersApiService, useValue: mockOrdersApi },
        { provide: RefundsApiService, useValue: mockRefundsApi },
        ConfirmationService,
        MessageService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(QuotationDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should format agentDisplayName correctly when agent is loaded vs missing', () => {
    component.order = {
      id: '1',
      agent: { firstName: 'John', lastName: 'Doe' },
    } as unknown as QuotationDetail;
    expect(component.agentDisplayName).toBe('John Doe');

    component.order = {
      id: '2',
      agent: null,
    } as unknown as QuotationDetail;
    expect(component.agentDisplayName).toBe('Office');
  });

  it('should identify customer orders vs agent quotations correctly', () => {
    // 1. Direct Checkout customer store order
    component.order = { id: '1', isDirectCheckout: true } as unknown as QuotationDetail;
    expect(component.isCustomerOrder).toBe(true);
    expect(component.isQuotation).toBe(false);
    expect(component.canCancelOrder).toBe(false);

    // 2. Cart checkout customer store order (paymentMethodType set, no agentId)
    component.order = { id: '2', paymentMethodType: 'E_WALLET', agentId: null } as unknown as QuotationDetail;
    expect(component.isCustomerOrder).toBe(true);
    expect(component.isQuotation).toBe(false);
    expect(component.canCancelOrder).toBe(false);

    // 3. Agent generated quotation (isDirectCheckout = false, paymentMethodType = null)
    component.order = { id: '3', isDirectCheckout: false, paymentMethodType: null } as unknown as QuotationDetail;
    expect(component.isCustomerOrder).toBe(false);
    expect(component.isQuotation).toBe(true);

    // 4. Paid / finished agent quotation (has agentId and paymentMethodType)
    component.order = {
      id: '4',
      isDirectCheckout: false,
      paymentMethodType: 'BANK_TRANSFER',
      agentId: 'agent-uuid-1',
    } as unknown as QuotationDetail;
    expect(component.isCustomerOrder).toBe(false);
    expect(component.isQuotation).toBe(true);
  });

  it('should manage refund proof files correctly', () => {
    component.uploadedRefundFiles.set([
      { id: '1', url: '/uploads/img1.jpg', fileId: 'file-1', isVideo: false, name: 'img1.jpg', uploading: false },
      { id: '2', url: '/uploads/video1.mp4', fileId: 'file-2', isVideo: true, name: 'video1.mp4', uploading: false },
    ]);

    expect(component.uploadedRefundFiles().length).toBe(2);
    expect(component.uploadingRefundFiles()).toBe(false);

    component.removeRefundFile(0);
    expect(component.uploadedRefundFiles().length).toBe(1);
    expect(component.uploadedRefundFiles()[0].fileId).toBe('file-2');
  });

  it('should return appropriate reasons for pre-receipt vs post-receipt orders', () => {
    // Pre-receipt order
    component.order = { status: 'pending_payment' } as unknown as QuotationDetail;
    expect(component.isPreReceipt).toBe(true);
    expect(component.refundReasonsList.some(r => r.value === 'change_of_mind')).toBe(true);
    expect(component.refundReasonsList.some(r => r.value === 'damaged')).toBe(false);

    // Post-receipt order
    component.order = { status: 'delivered' } as unknown as QuotationDetail;
    expect(component.isPreReceipt).toBe(false);
    expect(component.refundReasonsList.some(r => r.value === 'damaged')).toBe(true);
    expect(component.refundReasonsList.some(r => r.value === 'change_of_mind')).toBe(false);
  });

  it('should navigate to refund details if REFUND_READ permission exists, or stay on page if not', () => {
    const router = TestBed.inject(Router);
    const routerSpy = vi.spyOn(router, 'navigate');
    const fetchSpy = vi.spyOn(component, 'fetchQuotation');

    component.orderId = 'ord-123';
    component.order = { id: 'ord-123', status: 'delivered', items: [{ id: '1', quantity: 2 }] } as unknown as QuotationDetail;
    component.selectedReason = 'damaged';
    component.refundItems = [
      { orderItemId: 1, variationName: 'v', productName: 'p', availableQty: 2, refundQty: 1, unitPrice: 10, selected: true },
    ];

    // 1. With REFUND_READ permission
    const permSpy = vi.spyOn(component['authService'], 'hasPermission').mockImplementation(
      perm => perm === PermissionAction.REFUND_READ
    );

    component.submitRefundRequest();
    expect(routerSpy).toHaveBeenCalledWith(['/requests/refunds', 99]);

    // 2. Without REFUND_READ permission
    routerSpy.mockReset();
    permSpy.mockReturnValue(false);

    component.submitRefundRequest();
    expect(routerSpy).not.toHaveBeenCalled();
    expect(fetchSpy).toHaveBeenCalled();
  });

  it('should extract latestResubmissionNote from payment approvals history', () => {
    component.order = {
      id: 'ord-1',
      paymentApprovals: [
        {
          status: PaymentApprovalStatus.FOR_RESUBMISSION,
          histories: [
            { status: PaymentApprovalStatus.FOR_RESUBMISSION, decisionNote: 'Receipt is blurry, please send clear copy.' },
            { status: PaymentApprovalStatus.PENDING, decisionNote: null },
          ],
        },
      ],
    } as unknown as QuotationDetail;

    expect(component.latestResubmissionNote).toBe('Receipt is blurry, please send clear copy.');
  });

  it('should pre-populate destination and channel on showSubmitPaymentProof when previous approval exists', () => {
    component.order = {
      id: 'ord-1',
      paymentApprovals: [
        {
          destination: PaymentDestination.BPI,
          channel: PaymentChannel.DIRECT_BANK,
          status: PaymentApprovalStatus.FOR_RESUBMISSION,
        },
      ],
    } as unknown as QuotationDetail;

    component.showSubmitPaymentProof();

    expect(component.submitPaymentProofVisible).toBe(true);
    expect(component.selectedPaymentDestination()).toBe(PaymentDestination.BPI);
    expect(component.selectedChannelOption()).toBe('DIRECT_BANK');
    expect(component.selectedFile()).toBeNull();
    expect(component.proofPreviewUrl()).toBeNull();
  });

  it('should generate preview URL on onFileSelected and revoke on clearSelectedProof', () => {
    const mockFile = new File(['content'], 'receipt.jpg', { type: 'image/jpeg' });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:http://localhost/mock-receipt');
    const revokeSpy = vi.spyOn(URL, 'revokeObjectURL');

    component.onFileSelected({ files: [mockFile] } as unknown as FileSelectEvent);

    expect(component.selectedFile()).toBe(mockFile);
    expect(component.proofPreviewUrl()).toBe('blob:http://localhost/mock-receipt');
    expect(revokeSpy).not.toHaveBeenCalled();

    component.clearSelectedProof();
    expect(component.selectedFile()).toBeNull();
    expect(component.proofPreviewUrl()).toBeNull();
    expect(revokeSpy).toHaveBeenCalledWith('blob:http://localhost/mock-receipt');
  });

  describe('7-day refund window for completed quotations', () => {
    it('should allow refund initiation when completed within 7 days', () => {
      const fourDaysAgo = new Date(Date.now() - 4 * 24 * 60 * 60 * 1000).toISOString();

      component.order = {
        id: 'ord-100',
        status: 'completed',
        agentId: 'agent-1',
        isDirectCheckout: false,
        statusHistory: [
          { status: 'completed', createdAt: fourDaysAgo },
          { status: 'pending', createdAt: new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString() },
        ],
      } as unknown as QuotationDetail;

      vi.spyOn(component['authService'], 'hasPermission').mockReturnValue(true);

      expect(component.isQuotation).toBe(true);
      expect(component.isCompletedOver7Days).toBe(false);
      expect(component.canInitiateRefund).toBe(true);
    });

    it('should not allow refund initiation when completed more than 7 days ago', () => {
      const eightDaysAgo = new Date(Date.now() - 8 * 24 * 60 * 60 * 1000).toISOString();

      component.order = {
        id: 'ord-101',
        status: 'completed',
        agentId: 'agent-1',
        isDirectCheckout: false,
        statusHistory: [
          { status: 'completed', createdAt: eightDaysAgo },
          { status: 'pending', createdAt: new Date(Date.now() - 15 * 24 * 60 * 60 * 1000).toISOString() },
        ],
      } as unknown as QuotationDetail;

      vi.spyOn(component['authService'], 'hasPermission').mockReturnValue(true);

      expect(component.isQuotation).toBe(true);
      expect(component.isCompletedOver7Days).toBe(true);
      expect(component.canInitiateRefund).toBe(false);
    });

    it('should fallback to updatedAt when statusHistory has no completed entry', () => {
      const tenDaysAgo = new Date(Date.now() - 10 * 24 * 60 * 60 * 1000).toISOString();

      component.order = {
        id: 'ord-102',
        status: 'completed',
        agentId: 'agent-1',
        updatedAt: tenDaysAgo,
        statusHistory: [],
      } as unknown as QuotationDetail;

      vi.spyOn(component['authService'], 'hasPermission').mockReturnValue(true);

      expect(component.isCompletedOver7Days).toBe(true);
      expect(component.canInitiateRefund).toBe(false);
    });
  });
});

