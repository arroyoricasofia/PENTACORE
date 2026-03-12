import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AccountsFilterModal } from './accounts-filter-modal';

describe('AccountsFilterModal', () => {
  let component: AccountsFilterModal;
  let fixture: ComponentFixture<AccountsFilterModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AccountsFilterModal]
    })
    .compileComponents();

    fixture = TestBed.createComponent(AccountsFilterModal);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
