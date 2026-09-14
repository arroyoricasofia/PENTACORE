import { ComponentFixture, TestBed } from '@angular/core/testing';
import { signal } from '@angular/core';
import { CustomerChat } from './customer-chat';
import { CustomerChatApiService } from '../../services/customer-chat-api.service';
import { CustomerChatLauncherService } from '../../services/customer-chat-launcher.service';
import { TransmitService } from '../../../../core/services/transmit.service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';
import { MessageService } from 'primeng/api';
import { Router, NavigationStart, Event as RouterEvent } from '@angular/router';
import { of, Subject } from 'rxjs';

describe('CustomerChat', () => {
  let component: CustomerChat;
  let fixture: ComponentFixture<CustomerChat>;
  let routerEventsSubject: Subject<RouterEvent>;

  const chatApiMock = {
    getMyActiveConversation: () => of({ blocked: true }),
    getMessages: () => of({ messages: [], hasMore: false }),
    getStream: () => of({ channel: 'chat-channel' }),
    markAsRead: () => of({}),
    sendMessage: () => of({}),
  };

  const transmitServiceMock = {
    subscribe: () => of({}),
    unsubscribe: () => undefined,
  };

  const brandThemeServiceMock = {
    companyName: signal('Pentacore'),
  };

  beforeEach(async () => {
    routerEventsSubject = new Subject();

    const routerMock = {
      events: routerEventsSubject.asObservable(),
      navigate: () => Promise.resolve(true),
    };

    await TestBed.configureTestingModule({
      imports: [CustomerChat],
      providers: [
        { provide: CustomerChatApiService, useValue: chatApiMock },
        { provide: TransmitService, useValue: transmitServiceMock },
        { provide: BrandThemeService, useValue: brandThemeServiceMock },
        { provide: Router, useValue: routerMock },
        MessageService,
        CustomerChatLauncherService,
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(CustomerChat);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should close chat when popstate event is triggered on window', () => {
    component.isOpen = true;
    expect(component.isOpen).toBe(true);

    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(component.isOpen).toBe(false);
  });

  it('should close chat when NavigationStart event is fired on Router', () => {
    component.isOpen = true;
    expect(component.isOpen).toBe(true);

    routerEventsSubject.next(new NavigationStart(1, '/shop'));
    expect(component.isOpen).toBe(false);
  });

  it('should remain closed without error if popstate occurs while chat is already closed', () => {
    component.isOpen = false;
    window.dispatchEvent(new PopStateEvent('popstate'));
    expect(component.isOpen).toBe(false);
  });
});
