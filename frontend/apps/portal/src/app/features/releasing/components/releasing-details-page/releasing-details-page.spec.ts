import { ComponentFixture, TestBed } from '@angular/core/testing';
import { RouterTestingModule } from '@angular/router/testing';

import { ReleasingDetailsPage } from './releasing-details-page';
import { provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';

describe('ReleasingDetailsPage', () => {
  let component: ReleasingDetailsPage;
  let fixture: ComponentFixture<ReleasingDetailsPage>;

  beforeEach(async () => {
    // Mock ResizeObserver which is used by PrimeNG components
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (globalThis as any).ResizeObserver = class ResizeObserver {
      // eslint-disable-next-line @typescript-eslint/no-empty-function
      observe() {}
      // eslint-disable-next-line @typescript-eslint/no-empty-function
      unobserve() {}
      // eslint-disable-next-line @typescript-eslint/no-empty-function
      disconnect() {}
    };
    await TestBed.configureTestingModule({
      imports: [ReleasingDetailsPage, RouterTestingModule],
      providers: [provideRouter([]), provideAnimationsAsync('noop')],
    }).compileComponents();

    fixture = TestBed.createComponent(ReleasingDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
