import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ExchangeDetailsPage } from './exchange-details-page';

describe('ExchangeDetailsPage', () => {
  let component: ExchangeDetailsPage;
  let fixture: ComponentFixture<ExchangeDetailsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ExchangeDetailsPage],
    }).compileComponents();

    fixture = TestBed.createComponent(ExchangeDetailsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
