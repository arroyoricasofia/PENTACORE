import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { provideRouter } from '@angular/router';
import { RegisteredHeader } from './registered-header';
import { NotificationsStateService } from '../../../../features/notifications/services/notifications-state.service';
import { ConfirmationService, MessageService } from 'primeng/api';

describe('RegisteredHeader', () => {
  let component: RegisteredHeader;
  let fixture: ComponentFixture<RegisteredHeader>;

  const notificationsStateMock = {
    notifications: signal([]),
    unreadCount: signal(0),
    markAsRead: () => undefined,
    markAllAsRead: () => undefined,
    remove: () => undefined,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [RegisteredHeader],
      providers: [
        provideRouter([]),
        { provide: NotificationsStateService, useValue: notificationsStateMock },
        MessageService,
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(RegisteredHeader);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
