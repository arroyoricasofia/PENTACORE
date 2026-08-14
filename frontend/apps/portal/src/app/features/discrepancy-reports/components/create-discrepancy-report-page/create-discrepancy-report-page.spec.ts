import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CreateDiscrepancyReportPage } from './create-discrepancy-report-page';

describe('CreateDiscrepancyReportPage', () => {
  let component: CreateDiscrepancyReportPage;
  let fixture: ComponentFixture<CreateDiscrepancyReportPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateDiscrepancyReportPage],
    }).compileComponents();

    fixture = TestBed.createComponent(CreateDiscrepancyReportPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
