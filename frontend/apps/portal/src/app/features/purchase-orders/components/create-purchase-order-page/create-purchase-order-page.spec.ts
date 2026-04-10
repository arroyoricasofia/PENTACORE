import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CreatePurchaseOrderPage } from './create-purchase-order-page';

describe('CreatePurchaseOrderPage', () => {
  let component: CreatePurchaseOrderPage;
  let fixture: ComponentFixture<CreatePurchaseOrderPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CreatePurchaseOrderPage],
    }).compileComponents();

    fixture = TestBed.createComponent(CreatePurchaseOrderPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
