import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EventsLayout } from './events-layout';

describe('EventsLayout', () => {
  let component: EventsLayout;
  let fixture: ComponentFixture<EventsLayout>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventsLayout]
    })
    .compileComponents();

    fixture = TestBed.createComponent(EventsLayout);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
