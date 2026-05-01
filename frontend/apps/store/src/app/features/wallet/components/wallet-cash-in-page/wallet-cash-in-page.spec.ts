import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WalletCashInPage } from './wallet-cash-in-page';
import { ConfirmationService, MessageService } from 'primeng/api';

describe('WalletCashInPage', () => {
  let component: WalletCashInPage;
  let fixture: ComponentFixture<WalletCashInPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WalletCashInPage],
      providers: [MessageService, ConfirmationService],
    }).compileComponents();

    fixture = TestBed.createComponent(WalletCashInPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
