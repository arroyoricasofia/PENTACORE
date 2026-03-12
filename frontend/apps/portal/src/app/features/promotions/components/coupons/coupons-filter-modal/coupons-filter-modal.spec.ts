import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CouponsFilterModal } from './coupons-filter-modal';

describe('CouponsFilterModal', () => {
  let component: CouponsFilterModal;
  let fixture: ComponentFixture<CouponsFilterModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CouponsFilterModal]
    })
    .compileComponents();

    fixture = TestBed.createComponent(CouponsFilterModal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
