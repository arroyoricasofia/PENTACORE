import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EventDetailsPage } from './event-details-page';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { EventsApiService } from '../../../services/events-api';
import { of } from 'rxjs';
import { ConfirmationService } from 'primeng/api';

describe('EventDetailsPage', () => {
  let component: EventDetailsPage;
  let fixture: ComponentFixture<EventDetailsPage>;

  beforeEach(async () => {
    const mockEventsApi = {
      get: () => of({}),
      delete: () => of({}),
    };

    await TestBed.configureTestingModule({
      imports: [EventDetailsPage],
      providers: [
        provideRouter([]),
        provideNoopAnimations(),
        { provide: EventsApiService, useValue: mockEventsApi },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({}),
            },
          },
        },
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(EventDetailsPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
