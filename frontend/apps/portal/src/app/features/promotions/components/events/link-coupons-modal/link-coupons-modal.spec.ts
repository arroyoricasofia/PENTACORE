import { ComponentFixture, TestBed } from '@angular/core/testing';

import { LinkCouponsModal } from './link-coupons-modal';

describe('LinkCouponsModal', () => {
  let component: LinkCouponsModal;
  let fixture: ComponentFixture<LinkCouponsModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LinkCouponsModal]
    })
    .compileComponents();

    fixture = TestBed.createComponent(LinkCouponsModal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
