import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EventsHistoryPage } from './events-history-page';

describe('EventsHistoryPage', () => {
  let component: EventsHistoryPage;
  let fixture: ComponentFixture<EventsHistoryPage>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventsHistoryPage]
    })
    .compileComponents();

    fixture = TestBed.createComponent(EventsHistoryPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
