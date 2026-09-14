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

  describe('Attachment handling', () => {
    it('should correctly identify image attachments', () => {
      expect(component.isImageAttachment({ id: '1', messageId: 'm1', url: 'https://cdn.example.com/attachments/123.jpg', uploadedAt: '' })).toBe(true);
      expect(component.isImageAttachment({ id: '2', messageId: 'm1', url: 'https://cdn.example.com/attachments/123?sig=abc', mimeType: 'image/png', uploadedAt: '' })).toBe(true);
      expect(component.isImageAttachment({ id: '3', messageId: 'm1', url: 'https://cdn.example.com/attachments/123', originalFilename: 'photo.webp', uploadedAt: '' })).toBe(true);
      expect(component.isImageAttachment({ id: '4', messageId: 'm1', url: 'https://cdn.example.com/attachments/doc.pdf', uploadedAt: '' })).toBe(false);
      expect(component.isImageAttachment(undefined)).toBe(false);
      expect(component.isImageAttachment('')).toBe(false);
    });

    it('should resolve attachment filename prioritizing originalFilename and name', () => {
      expect(component.getFileName({ id: '1', messageId: 'm1', url: 'https://cdn.example.com/attachments/uuid-123.pdf', originalFilename: 'invoice.pdf', uploadedAt: '' })).toBe('invoice.pdf');
      expect(component.getFileName({ id: '2', messageId: 'm1', url: 'https://cdn.example.com/attachments/uuid-123.pdf', name: 'receipt.pdf', uploadedAt: '' })).toBe('receipt.pdf');
      expect(component.getFileName({ id: '3', messageId: 'm1', url: 'https://cdn.example.com/attachments/my-doc.docx', uploadedAt: '' })).toBe('my-doc.docx');
      expect(component.getFileName(undefined)).toBe('File Attachment');
      expect(component.getFileName('')).toBe('File Attachment');
    });

    it('should correctly format attachment URLs', () => {
      expect(component.getAttachmentUrl('https://nyc3.digitaloceanspaces.com/attachments/123.pdf')).toBe('https://nyc3.digitaloceanspaces.com/attachments/123.pdf');
      expect(component.getAttachmentUrl('http://localhost:3333/uploads/attachments/123.pdf')).toBe('http://localhost:3333/uploads/attachments/123.pdf');
      expect(component.getAttachmentUrl('')).toBe('');
      expect(component.getAttachmentUrl(undefined)).toBe('');
    });
  });
});
