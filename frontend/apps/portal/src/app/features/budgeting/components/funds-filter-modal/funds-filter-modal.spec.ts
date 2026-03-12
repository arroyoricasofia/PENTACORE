import { ComponentFixture, TestBed } from '@angular/core/testing';

import { FundsFilterModal } from './funds-filter-modal';

describe('FundsFilterModal', () => {
  let component: FundsFilterModal;
  let fixture: ComponentFixture<FundsFilterModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FundsFilterModal]
    })
    .compileComponents();

    fixture = TestBed.createComponent(FundsFilterModal);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
