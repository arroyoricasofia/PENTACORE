import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { DiscrepancyReportsDetailsPage } from './discrepancy-reports-details-page';

describe('DiscrepancyReportsDetailsPage', () => {
  let component: DiscrepancyReportsDetailsPage;
  let fixture: ComponentFixture<DiscrepancyReportsDetailsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [DiscrepancyReportsDetailsPage],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(DiscrepancyReportsDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
