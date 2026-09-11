import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { MainLayout } from './main-layout';
import { provideRouter } from '@angular/router';
import { NotificationsStateService } from '../../../features/notifications/services/notifications-state.service';
import { ConfirmationService, MessageService } from 'primeng/api';

describe('MainLayout', () => {
  let component: MainLayout;
  let fixture: ComponentFixture<MainLayout>;

  const notificationsStateMock = {
    notifications: signal([]),
    unreadCount: signal(0),
    markAsRead: () => undefined,
    markAllAsRead: () => undefined,
    remove: () => undefined,
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [MainLayout],
      providers: [
        provideRouter([]),
        { provide: NotificationsStateService, useValue: notificationsStateMock },
        MessageService,
        ConfirmationService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(MainLayout);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should expose isHeaderVisible and isScrolled signals', () => {
    expect(component.isHeaderVisible).toBeDefined();
    expect(component.isScrolled).toBeDefined();
    expect(typeof component.isHeaderVisible()).toBe('boolean');
    expect(typeof component.isScrolled()).toBe('boolean');
  });
});
