import { ComponentFixture, TestBed } from '@angular/core/testing';

import { QuotationDetailsPage } from './quotation-details-page';

describe('QuotationDetailsPage', () => {
  let component: QuotationDetailsPage;
  let fixture: ComponentFixture<QuotationDetailsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [QuotationDetailsPage]
    })
    .compileComponents();

    fixture = TestBed.createComponent(QuotationDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
