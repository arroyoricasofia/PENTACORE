import { ComponentFixture, TestBed } from '@angular/core/testing';

import { SupplierDetailsPage } from './supplier-details-page';

describe('SupplierDetailsPage', () => {
  let component: SupplierDetailsPage;
  let fixture: ComponentFixture<SupplierDetailsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SupplierDetailsPage],
    }).compileComponents();

    fixture = TestBed.createComponent(SupplierDetailsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
