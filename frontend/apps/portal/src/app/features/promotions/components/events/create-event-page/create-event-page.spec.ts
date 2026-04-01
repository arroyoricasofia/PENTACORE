import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, ActivatedRoute } from '@angular/router';
import { NO_ERRORS_SCHEMA } from '@angular/core';

import { CreateEventPage } from './create-event-page';
import { Title } from '@angular/platform-browser';
import { EventsApiService } from '../../../services/events-api';
import { of } from 'rxjs';

describe('CreateEventPage', () => {
  let component: CreateEventPage;
  let fixture: ComponentFixture<CreateEventPage>;

  beforeEach(async () => {
    const mockEventsApi = {
      get: () => of({}),
      create: () => of({}),
      update: () => of({}),
    };

    const mockActivatedRoute = {
      snapshot: {
        queryParamMap: {
          get: () => null,
        },
      },
    };

    await TestBed.configureTestingModule({
      imports: [CreateEventPage],
      providers: [
        provideRouter([]),
        { provide: EventsApiService, useValue: mockEventsApi },
        { provide: ActivatedRoute, useValue: mockActivatedRoute },
        Title,
      ],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();

    fixture = TestBed.createComponent(CreateEventPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
