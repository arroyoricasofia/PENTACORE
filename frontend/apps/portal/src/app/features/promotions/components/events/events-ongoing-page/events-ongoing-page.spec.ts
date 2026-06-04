import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EventsOngoingPage } from './events-ongoing-page';

import { Title } from '@angular/platform-browser';
import { of } from 'rxjs';
import { EventsApiService } from '../../../services/events-api';
import { ConfirmationService } from 'primeng/api';

describe('EventsOngoingPage', () => {
  let component: EventsOngoingPage;
  let fixture: ComponentFixture<EventsOngoingPage>;

  const eventsApiMock = {
    getByStatus: () => of({ events: [] }),
    delete: () => of(null),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventsOngoingPage],
      providers: [
        { provide: EventsApiService, useValue: eventsApiMock },
        Title,
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(EventsOngoingPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
