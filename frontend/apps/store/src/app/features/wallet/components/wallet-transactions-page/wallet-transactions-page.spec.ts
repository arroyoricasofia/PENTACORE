import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WalletTransactionsPage } from './wallet-transactions-page';
import { ConfirmationService, MessageService } from 'primeng/api';

describe('WalletTransactionsPage', () => {
  let component: WalletTransactionsPage;
  let fixture: ComponentFixture<WalletTransactionsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WalletTransactionsPage],
      providers: [MessageService, ConfirmationService],
    }).compileComponents();

    fixture = TestBed.createComponent(WalletTransactionsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
