import { ComponentFixture, TestBed } from '@angular/core/testing';

import { ChatPage } from './chat-page';

import { ChatApiService } from '../../services/chat-api';
import { TransmitService } from '../../../../shared/services/transmit.service';
import { MessageService } from 'primeng/api';
import { of } from 'rxjs';

describe('ChatPage', () => {
  let component: ChatPage;
  let fixture: ComponentFixture<ChatPage>;

  beforeAll(() => {
    // Mock EventSource for JSDOM
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (globalThis as any).EventSource = class {
      onopen = null;
      onerror = null;
      onmessage = null;
      close() {
        // Mock implementation
      }
      addEventListener() {
        // Mock implementation
      }
      removeEventListener() {
        // Mock implementation
      }
    };
  });

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ChatPage],
      providers: [
        {
          provide: ChatApiService,
          useValue: {
            getConversations: () => of({ conversations: [], meta: {} }),
            getMessages: () => of({ messages: [], meta: {} }),
            getStream: () => of({ channel: 'test' }),
            getConversation: () => of({}),
            markAsRead: () => of({}),
          },
        },
        {
          provide: TransmitService,
          useValue: {
            subscribe: () => of({}),
            unsubscribe: () => {
              // Mock implementation
            },
          },
        },
        {
          provide: MessageService,
          useValue: {
            add: () => {
              // Mock implementation
            },
          },
        },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(ChatPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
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
      expect(component.getFileName(undefined)).toBe('Attachment');
      expect(component.getFileName('')).toBe('Attachment');
    });

    it('should correctly format attachment URLs', () => {
      expect(component.getAttachmentUrl('https://nyc3.digitaloceanspaces.com/attachments/123.pdf')).toBe('https://nyc3.digitaloceanspaces.com/attachments/123.pdf');
      expect(component.getAttachmentUrl('http://localhost:3333/uploads/attachments/123.pdf')).toBe('http://localhost:3333/uploads/attachments/123.pdf');
      expect(component.getAttachmentUrl('')).toBe('');
      expect(component.getAttachmentUrl(undefined)).toBe('');
    });
  });
});
