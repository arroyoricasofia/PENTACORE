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
});
