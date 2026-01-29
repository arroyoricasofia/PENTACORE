import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CreateQuotationPage } from './create-quotation-page';

describe('CreateQuotationPage', () => {
  let component: CreateQuotationPage;
  let fixture: ComponentFixture<CreateQuotationPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreateQuotationPage]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CreateQuotationPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
