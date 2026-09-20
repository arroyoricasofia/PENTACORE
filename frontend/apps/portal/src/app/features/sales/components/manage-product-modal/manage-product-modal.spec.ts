import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';
import { vi } from 'vitest';
import { ManageProductModal } from './manage-product-modal';
import { SupplierApiService } from '../../../suppliers/services/supplier-api';
import { SalesApiService } from '../../services/sales-api';
import type { Supplier, SupplierPerformanceMetrics } from '@pentacore/models';
import type { SupplierEntry } from './manage-product-modal';

function createMockMetrics(overrides: Partial<SupplierPerformanceMetrics> = {}): SupplierPerformanceMetrics {
  return {
    avgLeadTimeDays: 21.4,
    minLeadTimeDays: 7,
    maxLeadTimeDays: 35,
    avgLeadTimeDeviationDays: 1.8,
    minDelayDays: 0,
    maxDelayDays: 2,
    onTimeDeliveryRate: 0,
    onTimeOrdersCount: 0,
    lateOrdersCount: 179,
    completedOrdersCount: 179,
    acceptedQualityRate: 99.8,
    goodUnitsCount: 18485,
    damagedUnitsCount: 25,
    semiDamagedUnitsCount: 10,
    missingUnitsCount: 0,
    totalExpectedUnits: 18520,
    ...overrides,
  };
}

function createMockSupplier(overrides: Partial<Supplier> = {}): Supplier {
  return {
    id: 's-1',
    name: 'Test Supplier',
    email: 'test@example.com',
    phoneNumber: '09123456789',
    addressId: 'a-1',
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    deletedAt: null,
    ...overrides,
  } as Supplier;
}

function createMockEntry(overrides: Partial<SupplierEntry> = {}): SupplierEntry {
  return {
    supplier: createMockSupplier(),
    status: 'NOT_CONTACTED',
    price: null,
    quantityPromised: null,
    updatedAt: null,
    isEditing: false,
    editPrice: null,
    editQuantityPromised: null,
    isTopRecommended: false,
    isFastest: false,
    isLowestCost: false,
    isHighlyReliable: false,
    isFullCoverage: false,
    recommendationLabel: null,
    ...overrides,
  };
}

describe('ManageProductModal', () => {
  let component: ManageProductModal;
  let fixture: ComponentFixture<ManageProductModal>;

  const mockSupplierApi = {
    getSupplierStocks: () => of({ commitments: [] }),
    updateSupplierStocks: () => of({ success: true }),
    getAll: () => of({ data: [] }),
  };

  const mockSalesApi = {
    updateThresholds: () => of({ success: true }),
  };

  const mockRouter = {
    navigate: () => Promise.resolve(true),
  };

  const mockMessageService = {
    add: vi.fn(),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ManageProductModal],
      providers: [
        { provide: SupplierApiService, useValue: mockSupplierApi },
        { provide: SalesApiService, useValue: mockSalesApi },
        { provide: Router, useValue: mockRouter },
        { provide: MessageService, useValue: mockMessageService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ManageProductModal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('3-Stage Contact Status Transitions', () => {
    it('should transition to RESPONDED when both price and promised stock are filled', () => {
      const entry = createMockEntry({
        status: 'NOT_CONTACTED',
        editPrice: 1200,
        editQuantityPromised: 50,
      });

      component.onCommitmentFieldChange(entry);
      expect(entry.status).toBe('RESPONDED');
    });

    it('should transition to CONTACTED when only price is entered', () => {
      const entry = createMockEntry({
        status: 'NOT_CONTACTED',
        editPrice: 1200,
        editQuantityPromised: null,
      });

      component.onCommitmentFieldChange(entry);
      expect(entry.status).toBe('CONTACTED');
    });

    it('should transition to CONTACTED when only promised stock is entered', () => {
      const entry = createMockEntry({
        status: 'NOT_CONTACTED',
        editPrice: null,
        editQuantityPromised: 100,
      });

      component.onCommitmentFieldChange(entry);
      expect(entry.status).toBe('CONTACTED');
    });

    it('should transition to NOT_CONTACTED when both fields are cleared or 0', () => {
      const entry = createMockEntry({
        status: 'RESPONDED',
        price: 1200,
        quantityPromised: 50,
        editPrice: 0,
        editQuantityPromised: null,
      });

      component.onCommitmentFieldChange(entry);
      expect(entry.status).toBe('NOT_CONTACTED');
    });

    it('should return correct status labels and PrimeNG severities', () => {
      expect(component.getStatusLabel('RESPONDED')).toBe('Responded');
      expect(component.getStatusSeverity('RESPONDED')).toBe('success');

      expect(component.getStatusLabel('CONTACTED')).toBe('Contacted');
      expect(component.getStatusSeverity('CONTACTED')).toBe('warn');

      expect(component.getStatusLabel('NOT_CONTACTED')).toBe('Not Contacted');
      expect(component.getStatusSeverity('NOT_CONTACTED')).toBe('secondary');
    });
  });

  describe('Historical Performance Scorecard Display Helpers', () => {
    const entryWithMetrics = createMockEntry({
      supplier: createMockSupplier({
        id: 'pinnacle',
        name: 'Pinnacle Board Solutions Inc.',
        metrics: createMockMetrics(),
      }),
      status: 'RESPONDED',
      price: 1450,
      quantityPromised: 150,
    });

    const entryWithoutMetrics = createMockEntry({
      supplier: createMockSupplier({
        id: 'newbie',
        name: 'New Supplier Corp',
      }),
      status: 'NOT_CONTACTED',
    });

    it('should format average lead time and lead time range correctly', () => {
      expect(component.getLeadTimeDisplay(entryWithMetrics)).toBe('21.4 days');
      expect(component.getLeadTimeRange(entryWithMetrics)).toBe('Min: 7d • Max: 35d');

      expect(component.getLeadTimeDisplay(entryWithoutMetrics)).toBe('—');
      expect(component.getLeadTimeRange(entryWithoutMetrics)).toBe('');
    });

    it('should format lead time deviation, delay class, and max delay correctly', () => {
      expect(component.getDeviationDisplay(entryWithMetrics)).toBe('+1.8 days late');
      expect(component.getDeviationClass(entryWithMetrics)).toBe('text-warning');
      expect(component.getMaxDelayDisplay(entryWithMetrics)).toBe('Max delay: +2.0d');

      // Early delivery
      const earlyEntry: SupplierEntry = {
        ...entryWithMetrics,
        supplier: {
          ...entryWithMetrics.supplier,
          metrics: {
            ...entryWithMetrics.supplier.metrics!,
            avgLeadTimeDeviationDays: -2.3,
          },
        },
      };
      expect(component.getDeviationDisplay(earlyEntry)).toBe('-2.3 days early');
      expect(component.getDeviationClass(earlyEntry)).toBe('text-success');

      // On schedule
      const onScheduleEntry: SupplierEntry = {
        ...entryWithMetrics,
        supplier: {
          ...entryWithMetrics.supplier,
          metrics: {
            ...entryWithMetrics.supplier.metrics!,
            avgLeadTimeDeviationDays: 0,
          },
        },
      };
      expect(component.getDeviationDisplay(onScheduleEntry)).toBe('On schedule');
      expect(component.getDeviationClass(onScheduleEntry)).toBe('');

      expect(component.getDeviationDisplay(entryWithoutMetrics)).toBe('—');
      expect(component.getDeviationClass(entryWithoutMetrics)).toBe('');
      expect(component.getMaxDelayDisplay(entryWithoutMetrics)).toBe('');
    });

    it('should format on-time delivery rate, detail, and semantic class', () => {
      expect(component.getOnTimeRateDisplay(entryWithMetrics)).toBe('0.0%');
      expect(component.getOnTimeRateClass(entryWithMetrics)).toBe('text-danger');
      expect(component.getOnTimeDetail(entryWithMetrics)).toBe('0 of 179 on time');

      // Excellent on-time rate
      const highOtdEntry: SupplierEntry = {
        ...entryWithMetrics,
        supplier: {
          ...entryWithMetrics.supplier,
          metrics: {
            ...entryWithMetrics.supplier.metrics!,
            onTimeDeliveryRate: 95.5,
          },
        },
      };
      expect(component.getOnTimeRateClass(highOtdEntry)).toBe('text-success');

      // Moderate on-time rate
      const midOtdEntry: SupplierEntry = {
        ...entryWithMetrics,
        supplier: {
          ...entryWithMetrics.supplier,
          metrics: {
            ...entryWithMetrics.supplier.metrics!,
            onTimeDeliveryRate: 82.0,
          },
        },
      };
      expect(component.getOnTimeRateClass(midOtdEntry)).toBe('text-warning');

      expect(component.getOnTimeRateDisplay(entryWithoutMetrics)).toBe('—');
      expect(component.getOnTimeRateClass(entryWithoutMetrics)).toBe('');
      expect(component.getOnTimeDetail(entryWithoutMetrics)).toBe('');
    });

    it('should format quality rate, detail, and semantic class', () => {
      expect(component.getQualityDisplay(entryWithMetrics)).toBe('99.8% Accepted');
      expect(component.getQualityClass(entryWithMetrics)).toBe('text-success');
      expect(component.getQualityDetail(entryWithMetrics)).toBe('18,485 of 18,520 good units');

      expect(component.getQualityDisplay(entryWithoutMetrics)).toBe('—');
      expect(component.getQualityClass(entryWithoutMetrics)).toBe('');
      expect(component.getQualityDetail(entryWithoutMetrics)).toBe('');
    });

    it('should format scorecard subtitle with completed orders and units', () => {
      expect(component.getScorecardSubtitle(entryWithMetrics)).toBe(
        'Evaluated across 179 completed orders • 18,520 units'
      );
      expect(component.getScorecardSubtitle(entryWithoutMetrics)).toBe(
        'No completed orders on record'
      );
    });

    it('should format currency gracefully or return dash', () => {
      expect(component.formatCurrency(null)).toBe('—');
      expect(component.formatCurrency(undefined)).toBe('—');
      expect(component.formatCurrency(1450)).toBe('₱1,450.00');
    });
  });

  describe('Inline Edit Mode Lifecycle', () => {
    it('should initialize and cancel editing cleanly', () => {
      const entry = createMockEntry({
        supplier: createMockSupplier({ id: 's-1', name: 'Supplier' }),
        status: 'NOT_CONTACTED',
        price: 500,
        quantityPromised: null,
      });

      component.onStartEditCommitment(entry);
      expect(entry.isEditing).toBe(true);
      expect(entry.editPrice).toBe(500);
      expect(entry.editQuantityPromised).toBeNull();

      // Modify edit values
      entry.editPrice = 600;
      entry.editQuantityPromised = 50;
      component.onCommitmentFieldChange(entry);
      expect(entry.status).toBe('RESPONDED');

      // Cancel editing
      component.onCancelEditCommitment(entry);
      expect(entry.isEditing).toBe(false);
      expect(entry.editPrice).toBe(500);
      expect(entry.editQuantityPromised).toBeNull();
    });
  });

  describe('Supplier Contact Information Display', () => {
    it('should format full contact information with address, phone, and email', () => {
      const supplier = createMockSupplier({
        email: 'sales@pinnacle.com',
        phoneNumber: '09171234567',
        address: {
          id: 'addr-1',
          userId: null,
          countryId: 1,
          addressLine: '123 Industrial Ave',
          cityMunicipality: 'Cavite City',
          province: 'Cavite',
          cityMunicipalityCode: null,
          provinceCode: null,
          barangay: null,
          barangayCode: null,
          street: null,
          postalCode: null,
          user: null,
          country: null,
        },
      });

      expect(component.getSupplierContactInfo(supplier)).toBe(
        '123 Industrial Ave, Cavite City, Cavite • 09171234567 • sales@pinnacle.com'
      );
    });

    it('should format partial contact information when only email is present', () => {
      const supplier = createMockSupplier({
        email: 'info@verdante.com',
        phoneNumber: null,
        address: null,
      });

      expect(component.getSupplierContactInfo(supplier)).toBe('info@verdante.com');
    });

    it('should return null when no address, phone, or email are recorded', () => {
      const supplier = createMockSupplier({
        email: null,
        phoneNumber: null,
        address: null,
      });

      expect(component.getSupplierContactInfo(supplier)).toBeNull();
    });
  });
});
