import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EventsUpcomingPage } from './events-upcoming-page';

describe('EventsUpcomingPage', () => {
  let component: EventsUpcomingPage;
  let fixture: ComponentFixture<EventsUpcomingPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventsUpcomingPage]
    })
    .compileComponents();

    fixture = TestBed.createComponent(EventsUpcomingPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
