import { ComponentFixture, TestBed } from '@angular/core/testing';

import { RefundsPage } from './refunds-page';
import { provideRouter } from '@angular/router';
import { provideAnimationsAsync } from '@angular/platform-browser/animations/async';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { RefundsStore } from '../../../store/refunds.store';

describe('RefundsPage', () => {
  let component: RefundsPage;
  let fixture: ComponentFixture<RefundsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RefundsPage],
      providers: [
        provideRouter([]), 
        provideAnimationsAsync('noop'),
        provideHttpClient(),
        provideHttpClientTesting(),
        RefundsStore
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RefundsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
