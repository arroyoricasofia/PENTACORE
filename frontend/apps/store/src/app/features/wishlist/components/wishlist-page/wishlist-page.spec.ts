import { ComponentFixture, TestBed } from '@angular/core/testing';

import { WishlistPage } from './wishlist-page';

import { provideRouter } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { ConfirmationService, MessageService } from 'primeng/api';
import { CartStore } from '@cart-store';
import { vi } from 'vitest';

describe('WishlistPage', () => {
  let component: WishlistPage;
  let fixture: ComponentFixture<WishlistPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [WishlistPage],
      providers: [
        provideRouter([]),
        Title,
        MessageService,
        ConfirmationService,
        { provide: CartStore, useValue: { addItem: vi.fn() } as unknown as typeof CartStore },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(WishlistPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
