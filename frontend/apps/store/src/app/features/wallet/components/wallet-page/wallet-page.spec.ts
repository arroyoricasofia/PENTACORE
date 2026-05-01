import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WalletPage } from './wallet-page';
import { ConfirmationService, MessageService } from 'primeng/api';

describe('WalletPage', () => {
  let component: WalletPage;
  let fixture: ComponentFixture<WalletPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WalletPage],
      providers: [MessageService, ConfirmationService],
    }).compileComponents();

    fixture = TestBed.createComponent(WalletPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
