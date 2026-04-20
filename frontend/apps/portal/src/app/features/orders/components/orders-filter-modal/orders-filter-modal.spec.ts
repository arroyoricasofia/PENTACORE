import { ComponentFixture, TestBed } from '@angular/core/testing';

import { OrdersFilterModal } from './orders-filter-modal';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { provideRouter } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { NO_ERRORS_SCHEMA } from '@angular/core';

describe('OrdersFilterModal', () => {
  let component: OrdersFilterModal;
  let fixture: ComponentFixture<OrdersFilterModal>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [OrdersFilterModal],
      providers: [provideRouter([]), provideNoopAnimations(), Title],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(OrdersFilterModal);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    fixture.detectChanges();
    expect(component).toBeTruthy();
  });
});
