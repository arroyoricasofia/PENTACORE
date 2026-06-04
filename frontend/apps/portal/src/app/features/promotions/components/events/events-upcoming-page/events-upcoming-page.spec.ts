import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EventsUpcomingPage } from './events-upcoming-page';

import { Title } from '@angular/platform-browser';
import { of } from 'rxjs';
import { EventsApiService } from '../../../services/events-api';
import { ConfirmationService } from 'primeng/api';

describe('EventsUpcomingPage', () => {
  let component: EventsUpcomingPage;
  let fixture: ComponentFixture<EventsUpcomingPage>;

  const eventsApiMock = {
    getByStatus: () => of({ events: [] }),
    delete: () => of(null),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventsUpcomingPage],
      providers: [
        { provide: EventsApiService, useValue: eventsApiMock },
        Title,
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(EventsUpcomingPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
