import { ComponentFixture, TestBed } from '@angular/core/testing';

import { DiscrepancyReportsPage } from './discrepancy-reports-page';

describe('DiscrepancyReportsPage', () => {
  let component: DiscrepancyReportsPage;
  let fixture: ComponentFixture<DiscrepancyReportsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DiscrepancyReportsPage],
    }).compileComponents();

    fixture = TestBed.createComponent(DiscrepancyReportsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
