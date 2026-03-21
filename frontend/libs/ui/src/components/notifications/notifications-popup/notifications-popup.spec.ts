import { ComponentFixture, TestBed } from '@angular/core/testing';

import { NotificationsPopup } from './notifications-popup';

describe('NotificationsPopup', () => {
  let component: NotificationsPopup;
  let fixture: ComponentFixture<NotificationsPopup>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NotificationsPopup],
    }).compileComponents();

    fixture = TestBed.createComponent(NotificationsPopup);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
