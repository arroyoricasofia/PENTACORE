import { ComponentFixture, TestBed } from '@angular/core/testing';

import { AdjustmentsPage } from './adjustments-page';
import { provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';

describe('AdjustmentsPage', () => {
  let component: AdjustmentsPage;
  let fixture: ComponentFixture<AdjustmentsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AdjustmentsPage],
      providers: [provideRouter([]), provideAnimationsAsync('noop')],
    }).compileComponents();

    fixture = TestBed.createComponent(AdjustmentsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
