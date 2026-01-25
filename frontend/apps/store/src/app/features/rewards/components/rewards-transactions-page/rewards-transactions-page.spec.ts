import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RewardsTransactionsPage } from './rewards-transactions-page';

describe('RewardsTransactionsPage', () => {
  let component: RewardsTransactionsPage;
  let fixture: ComponentFixture<RewardsTransactionsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RewardsTransactionsPage]
    })
    .compileComponents();

    fixture = TestBed.createComponent(RewardsTransactionsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
