import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CouponsDetailsPage } from './coupons-details-page';

describe('CouponsDetailsPage', () => {
  let component: CouponsDetailsPage;
  let fixture: ComponentFixture<CouponsDetailsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CouponsDetailsPage]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CouponsDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
