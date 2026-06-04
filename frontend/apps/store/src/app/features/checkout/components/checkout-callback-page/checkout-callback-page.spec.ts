import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CheckoutCallbackPage } from './checkout-callback-page';
import { provideRouter } from '@angular/router';
import { MessageService } from 'primeng/api';
import { HttpClientTestingModule } from '@angular/common/http/testing';

describe('CheckoutCallbackPage', () => {
  let component: CheckoutCallbackPage;
  let fixture: ComponentFixture<CheckoutCallbackPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CheckoutCallbackPage, HttpClientTestingModule],
      providers: [provideRouter([]), MessageService],
    }).compileComponents();

    fixture = TestBed.createComponent(CheckoutCallbackPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
