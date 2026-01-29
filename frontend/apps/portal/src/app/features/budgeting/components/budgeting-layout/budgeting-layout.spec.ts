import { ComponentFixture, TestBed } from '@angular/core/testing';

import { BudgetingLayout } from './budgeting-layout';

describe('BudgetingLayout', () => {
  let component: BudgetingLayout;
  let fixture: ComponentFixture<BudgetingLayout>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [BudgetingLayout]
    })
    .compileComponents();

    fixture = TestBed.createComponent(BudgetingLayout);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
