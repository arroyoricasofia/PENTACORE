import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EventsOngoingPage } from './events-ongoing-page';

describe('EventsOngoingPage', () => {
  let component: EventsOngoingPage;
  let fixture: ComponentFixture<EventsOngoingPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventsOngoingPage]
    })
    .compileComponents();

    fixture = TestBed.createComponent(EventsOngoingPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
