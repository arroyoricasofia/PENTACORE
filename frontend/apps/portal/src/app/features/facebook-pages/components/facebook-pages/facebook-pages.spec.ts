import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';

import { FacebookPages } from './facebook-pages';
import { ConfirmationService } from 'primeng/api';

describe('FacebookPages', () => {
  let component: FacebookPages;
  let fixture: ComponentFixture<FacebookPages>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FacebookPages],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FacebookPages);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
