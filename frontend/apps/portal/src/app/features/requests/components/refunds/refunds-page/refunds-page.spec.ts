import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RefundsPage } from './refunds-page';
import { provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';

describe('RefundsPage', () => {
  let component: RefundsPage;
  let fixture: ComponentFixture<RefundsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RefundsPage],
      providers: [provideRouter([]), provideAnimationsAsync('noop')],
    }).compileComponents();

    fixture = TestBed.createComponent(RefundsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
