import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BudgetingPage } from './budgeting-page';
import { provideRouter } from '@angular/router';

describe('BudgetingPage', () => {
  let component: BudgetingPage;
  let fixture: ComponentFixture<BudgetingPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BudgetingPage],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(BudgetingPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
