import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AddFundsModal } from './add-funds-modal';

describe('AddFundsModal', () => {
  let component: AddFundsModal;
  let fixture: ComponentFixture<AddFundsModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AddFundsModal]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AddFundsModal);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
