import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ReturnPolicyListModal } from './return-policy-list-modal';

describe('ReturnPolicyListModal', () => {
  let component: ReturnPolicyListModal;
  let fixture: ComponentFixture<ReturnPolicyListModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ReturnPolicyListModal]
    })
    .compileComponents();

    fixture = TestBed.createComponent(ReturnPolicyListModal);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
