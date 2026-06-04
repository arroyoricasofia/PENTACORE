import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';

import { OrderStatusDialogue } from './order-status-dialogue';

describe('OrderStatusDialogue', () => {
  let component: OrderStatusDialogue;
  let fixture: ComponentFixture<OrderStatusDialogue>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrderStatusDialogue],
      providers: [
        MessageService,
        ConfirmationService,
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(OrderStatusDialogue);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('visible', false);
    fixture.componentRef.setInput('status', null);
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
