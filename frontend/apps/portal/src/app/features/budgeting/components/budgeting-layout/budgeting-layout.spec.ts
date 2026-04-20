import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BudgetingLayout } from './budgeting-layout';
import { provideRouter } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { NO_ERRORS_SCHEMA } from '@angular/core';

describe('BudgetingLayout', () => {
  let component: BudgetingLayout;
  let fixture: ComponentFixture<BudgetingLayout>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BudgetingLayout],
      providers: [provideRouter([]), provideNoopAnimations(), Title],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(BudgetingLayout);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
