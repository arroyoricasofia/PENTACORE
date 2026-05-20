import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ExchangeDetailsPage } from './exchange-details-page';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ConfirmationService } from 'primeng/api';

describe('ExchangeDetailsPage', () => {
  let component: ExchangeDetailsPage;
  let fixture: ComponentFixture<ExchangeDetailsPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ExchangeDetailsPage],
      providers: [provideRouter([]), provideNoopAnimations(), ConfirmationService],
    }).compileComponents();

    fixture = TestBed.createComponent(ExchangeDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
