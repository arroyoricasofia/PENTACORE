import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EventsHistoryPage } from './events-history-page';

import { Title } from '@angular/platform-browser';
import { of } from 'rxjs';
import { EventsApiService } from '../../../services/events-api';
import { ConfirmationService } from 'primeng/api';

describe('EventsHistoryPage', () => {
  let component: EventsHistoryPage;
  let fixture: ComponentFixture<EventsHistoryPage>;

  const eventsApiMock = {
    getByStatus: () => of({ events: [] }),
    delete: () => of(null),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventsHistoryPage],
      providers: [
        { provide: EventsApiService, useValue: eventsApiMock },
        Title,
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(EventsHistoryPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
