import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RequestDetailsPage } from './request-details-page';
import { provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { RefundsStore } from '../../../store/refunds.store';
import { ConfirmationService } from 'primeng/api';

describe('RequestDetailsPage', () => {
  let component: RequestDetailsPage;
  let fixture: ComponentFixture<RequestDetailsPage>;

  beforeAll(() => {
    // Mock EventSource for JSDOM
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (globalThis as any).EventSource = class {
      onopen = null;
      onerror = null;
      onmessage = null;
      close() {
        // Mock implementation
      }
      addEventListener() {
        // Mock implementation
      }
      removeEventListener() {
        // Mock implementation
      }
    };
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RequestDetailsPage],
      providers: [
        provideRouter([]),
        provideAnimationsAsync('noop'),
        provideHttpClient(),
        provideHttpClientTesting(),
        RefundsStore,
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RequestDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
