import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';

import { NotificationsPopup } from './notifications-popup';
import { NotificationsStateService } from '../../services/notifications-state.service';

describe('NotificationsPopup', () => {
  let component: NotificationsPopup;
  let fixture: ComponentFixture<NotificationsPopup>;

  const notificationsStateMock = {
    notifications: signal([]),
    unreadCount: signal(0),
    markAsRead: () => undefined,
    markAllAsRead: () => undefined,
    remove: () => undefined,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NotificationsPopup],
      providers: [
        provideRouter([]),
        { provide: NotificationsStateService, useValue: notificationsStateMock },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(NotificationsPopup);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
