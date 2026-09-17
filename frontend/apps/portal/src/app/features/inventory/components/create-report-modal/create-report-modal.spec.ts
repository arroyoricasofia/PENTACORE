import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

import { CreateReportModal } from './create-report-modal';

describe('CreateReportModal', () => {
  let component: CreateReportModal;
  let fixture: ComponentFixture<CreateReportModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateReportModal],
      providers: [provideHttpClient(), provideNoopAnimations()],
    }).compileComponents();

    fixture = TestBed.createComponent(CreateReportModal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize with default date range (start of month to today)', () => {
    expect(component.customStartDate).toBeTruthy();
    expect(component.customEndDate).toBeTruthy();
    expect(component.isDateRangeValid).toBe(true);
  });

  it('should clamp end date when an end date earlier than start date is passed', () => {
    const startDate = new Date('2026-09-05');
    component.onStartDateChange(startDate);

    const invalidEndDate = new Date('2026-09-02');
    component.onEndDateChange(invalidEndDate);

    expect(component.customEndDate!.getTime()).toBe(startDate.getTime());
    expect(component.customEndDate!.getTime()).toBeGreaterThanOrEqual(component.customStartDate!.getTime());
  });

  it('should advance end date when start date is set after current end date', () => {
    component.customStartDate = new Date('2026-09-01');
    component.customEndDate = new Date('2026-09-05');

    const newStartDate = new Date('2026-09-08');
    component.onStartDateChange(newStartDate);

    expect(component.customEndDate!.getTime()).toBe(newStartDate.getTime());
  });

  it('should return customStartDate as minEndDate', () => {
    const startDate = new Date('2026-09-03');
    component.customStartDate = startDate;
    expect(component.minEndDate).toBe(startDate);
  });

  it('should validate supervisor selection when format is PDF and a specific warehouse is selected', () => {
    component.format = 'pdf';
    component.selectedWarehouseId = 'all';
    expect(component.isSupervisorValid).toBe(true);
    expect(component.isFormValid).toBe(true);

    component.selectedWarehouseId = 'wh-uuid-1';
    component.selectedSupervisorId = null;
    expect(component.isSupervisorValid).toBe(false);
    expect(component.isFormValid).toBe(false);

    component.selectedSupervisorId = 'user-supervisor-uuid';
    expect(component.isSupervisorValid).toBe(true);
    expect(component.isFormValid).toBe(true);
  });

  it('should not require supervisor selection when format is CSV even for a specific warehouse', () => {
    component.format = 'csv';
    component.selectedWarehouseId = 'wh-uuid-1';
    component.selectedSupervisorId = null;
    expect(component.isSupervisorValid).toBe(true);
    expect(component.isFormValid).toBe(true);
  });
});
