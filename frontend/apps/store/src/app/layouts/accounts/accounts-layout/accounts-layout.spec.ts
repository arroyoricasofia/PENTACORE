import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AccountsLayout } from './accounts-layout';

describe('AccountsLayout', () => {
  let component: AccountsLayout;
  let fixture: ComponentFixture<AccountsLayout>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AccountsLayout]
    })
      .compileComponents();

    fixture = TestBed.createComponent(AccountsLayout);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
