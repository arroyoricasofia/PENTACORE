import { ComponentFixture, TestBed } from '@angular/core/testing';

import { TransactionDetailsModal } from './transaction-details-modal';

describe('TransactionDetailsModal', () => {
  let component: TransactionDetailsModal;
  let fixture: ComponentFixture<TransactionDetailsModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [TransactionDetailsModal],
    }).compileComponents();

    fixture = TestBed.createComponent(TransactionDetailsModal);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
