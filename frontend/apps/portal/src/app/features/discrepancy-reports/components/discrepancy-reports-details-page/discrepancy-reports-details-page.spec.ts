import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DiscrepancyReportsDetailsPage } from './discrepancy-reports-details-page';

describe('DiscrepancyReportsDetailsPage', () => {
  let component: DiscrepancyReportsDetailsPage;
  let fixture: ComponentFixture<DiscrepancyReportsDetailsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DiscrepancyReportsDetailsPage],
    }).compileComponents();

    fixture = TestBed.createComponent(DiscrepancyReportsDetailsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
