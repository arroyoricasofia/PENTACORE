import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AdjustmentsPage } from './adjustments-page';

describe('AdjustmentsPage', () => {
  let component: AdjustmentsPage;
  let fixture: ComponentFixture<AdjustmentsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdjustmentsPage],
    }).compileComponents();

    fixture = TestBed.createComponent(AdjustmentsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
