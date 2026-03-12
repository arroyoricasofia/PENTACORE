import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NO_ERRORS_SCHEMA } from '@angular/core';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { AccountsFilterModal } from './accounts-filter-modal';

describe('AccountsFilterModal', () => {
  let component: AccountsFilterModal;
  let fixture: ComponentFixture<AccountsFilterModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AccountsFilterModal],
      providers: [provideNoopAnimations()],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(AccountsFilterModal);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
