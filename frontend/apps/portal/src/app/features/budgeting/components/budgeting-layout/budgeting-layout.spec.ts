import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BudgetingLayout } from './budgeting-layout';
import { provideRouter } from '@angular/router';

describe('BudgetingLayout', () => {
  let component: BudgetingLayout;
  let fixture: ComponentFixture<BudgetingLayout>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BudgetingLayout],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(BudgetingLayout);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
