import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';

import { FulfillmentSelectDialogue } from './fulfillment-select-dialogue';

describe('FulfillmentSelectDialogue', () => {
  let component: FulfillmentSelectDialogue;
  let fixture: ComponentFixture<FulfillmentSelectDialogue>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [FulfillmentSelectDialogue],
      providers: [
        MessageService,
        ConfirmationService,
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(FulfillmentSelectDialogue);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
