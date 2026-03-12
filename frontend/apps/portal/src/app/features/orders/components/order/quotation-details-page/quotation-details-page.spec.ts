import { ComponentFixture, TestBed } from '@angular/core/testing';

import { QuotationDetailsPage } from './quotation-details-page';
import { provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';

describe('QuotationDetailsPage', () => {
  let component: QuotationDetailsPage;
  let fixture: ComponentFixture<QuotationDetailsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QuotationDetailsPage],
      providers: [provideRouter([]), provideAnimationsAsync('noop')],
    }).compileComponents();

    fixture = TestBed.createComponent(QuotationDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
