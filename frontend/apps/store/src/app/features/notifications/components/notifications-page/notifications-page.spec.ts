import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';

import { NotificationsPage } from './notifications-page';
import { NotificationsApiService } from '../../services/notifications-api.service';
import { NotificationsStateService } from '../../services/notifications-state.service';
import { ConfirmationService, MessageService } from 'primeng/api';

describe('NotificationsPage', () => {
  let component: NotificationsPage;
  let fixture: ComponentFixture<NotificationsPage>;

  const notificationsStateMock = {
    notifications: signal([]),
    unreadCount: signal(0),
    markAsRead: () => undefined,
    markAllAsRead: () => undefined,
    remove: () => undefined,
  };

  const notificationsApiMock = {
    index: () => of({ data: [], meta: null }),
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [NotificationsPage],
      providers: [
        provideRouter([]),
        { provide: NotificationsApiService, useValue: notificationsApiMock },
        { provide: NotificationsStateService, useValue: notificationsStateMock },
        MessageService,
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(NotificationsPage);
    component = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
