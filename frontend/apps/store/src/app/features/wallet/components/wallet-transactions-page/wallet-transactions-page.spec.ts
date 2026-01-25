import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WalletTransactionsPage } from './wallet-transactions-page';

describe('WalletTransactionsPage', () => {
  let component: WalletTransactionsPage;
  let fixture: ComponentFixture<WalletTransactionsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WalletTransactionsPage]
    })
    .compileComponents();

    fixture = TestBed.createComponent(WalletTransactionsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
