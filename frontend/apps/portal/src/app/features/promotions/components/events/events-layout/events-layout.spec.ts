import { ComponentFixture, TestBed } from '@angular/core/testing';

import { EventsLayout } from './events-layout';
import { provideRouter } from '@angular/router';

describe('EventsLayout', () => {
  let component: EventsLayout;
  let fixture: ComponentFixture<EventsLayout>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [EventsLayout],
      providers: [provideRouter([])],
    }).compileComponents();

    fixture = TestBed.createComponent(EventsLayout);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
