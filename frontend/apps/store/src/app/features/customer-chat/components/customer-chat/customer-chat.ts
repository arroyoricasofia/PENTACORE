import {
  Component,
  inject,
  OnInit,
  OnDestroy,
  ViewChild,
  ElementRef,
  AfterViewChecked,
  ChangeDetectorRef,
  HostListener,
  effect,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BadgeModule } from 'primeng/badge';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { ImageModule } from 'primeng/image';
import { MessageService } from 'primeng/api';
import { Router, NavigationStart } from '@angular/router';
import { Subscription, filter } from 'rxjs';
import {
  type ConversationDto,
  type MessageDto,
  type AttachmentDto,
  MessageDirection,
} from '@pentacore/models';
import { CustomerChatApiService } from '../../services/customer-chat-api.service';
import { CustomerChatLauncherService } from '../../services/customer-chat-launcher.service';
import { TransmitService } from '../../../../core/services/transmit.service';
import { environment } from '../../../../../environments/environment';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

interface ReadReceiptPayload {
  type: 'read_receipt';
  conversationId: string;
  readAt: string;
}

type TransmitPayload = MessageDto | ReadReceiptPayload;
type ActiveConversationResponse = ConversationDto | { blocked: true };

function isBlockedConversation(value: ActiveConversationResponse): value is { blocked: true } {
  return (
    typeof value === 'object' && value !== null && 'blocked' in value && value.blocked === true
  );
}

@Component({
  selector: 'app-customer-chat',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    BadgeModule,
    ButtonModule,
    InputTextModule,
    ProgressSpinnerModule,
    ImageModule,
  ],
  templateUrl: './customer-chat.html',
  styleUrl: './customer-chat.scss',
})
export class CustomerChat implements OnInit, OnDestroy, AfterViewChecked {
  private chatApi = inject(CustomerChatApiService);
  private chatLauncher = inject(CustomerChatLauncherService);
  private transmitService = inject(TransmitService);
  private cdr = inject(ChangeDetectorRef);
  private messageService = inject(MessageService);
  private router = inject(Router);
  protected brandThemeService = inject(BrandThemeService);

  @ViewChild('chatBody') chatBody!: ElementRef<HTMLDivElement>;
  @ViewChild('chatInput') chatInput?: ElementRef<HTMLInputElement>;

  private focusInput(): void {
    setTimeout(() => {
      this.chatInput?.nativeElement?.focus();
    }, 100);
  }

  isOpen = false;
  isLoading = true;
  isSending = false;
  isBlocked = false;

  conversation: ConversationDto | null = null;
  messages: MessageDto[] = [];
  /** ID of the oldest message in the current view — used as the cursor for loading older messages. */
  private oldestMessageId: string | undefined = undefined;
  hasMore = false;
  unreadCount = 0;
  newMessage = '';
  selectedFiles: File[] = [];

  private transmitSub: Subscription | null = null;
  private routerSub: Subscription | null = null;
  private activeChannel: string | null = null;
  private shouldScrollToBottom = false;
  isLoadingOlderMessages = false;
  private lastHandledOpenRequestId = 0;

  @HostListener('window:popstate')
  onPopState(): void {
    if (this.isOpen) {
      this.closeChat();
    }
  }

  /** Returns true when the chat body is scrolled within 100px of the bottom. */
  private isNearBottom(): boolean {
    const el = this.chatBody?.nativeElement;
    if (!el) return true;
    return el.scrollHeight - el.scrollTop - el.clientHeight < 100;
  }

  readonly MessageDirection = MessageDirection;
  private readonly openFromMenuEffect = effect(() => {
    const requestId = this.chatLauncher.getOpenRequestId();
    if (requestId <= this.lastHandledOpenRequestId) {
      return;
    }

    this.lastHandledOpenRequestId = requestId;
    this.openChat();
  });

  ngOnInit(): void {
    this.loadActiveConversation();
    this.routerSub = this.router.events
      .pipe(filter((event): event is NavigationStart => event instanceof NavigationStart))
      .subscribe(() => {
        if (this.isOpen) {
          this.closeChat();
        }
      });
  }

  ngAfterViewChecked(): void {
    if (this.shouldScrollToBottom) {
      this.shouldScrollToBottom = false;
      this.scrollToBottomDeferred();
    }
  }

  ngOnDestroy(): void {
    this.openFromMenuEffect.destroy();
    this.cleanupSubscription();
    if (this.routerSub) {
      this.routerSub.unsubscribe();
      this.routerSub = null;
    }
  }

  toggleChat(): void {
    if (this.isOpen) {
      this.closeChat();
      return;
    }

    this.openChat();
  }

  closeChat(): void {
    this.isOpen = false;
    this.cdr.markForCheck();
  }

  private openChat(): void {
    this.isOpen = true;
    this.focusInput();
    if (!this.conversation) {
      return;
    }

    this.shouldScrollToBottom = true;
    if (this.unreadCount > 0) {
      this.unreadCount = 0;
      this.chatApi.markAsRead(this.conversation.id).subscribe();
    }
  }

  private loadActiveConversation(): void {
    this.chatApi.getMyActiveConversation().subscribe({
      next: (conv: ActiveConversationResponse) => {
        if (isBlockedConversation(conv)) {
          this.isBlocked = true;
          this.conversation = null;
          this.messages = [];
          this.hasMore = false;
          this.oldestMessageId = undefined;
          this.isLoading = false;
          this.cdr.detectChanges();
          return;
        }

        const activeConversation = conv as ConversationDto;
        this.isBlocked = false;
        this.conversation = activeConversation;
        this.unreadCount = activeConversation.unreadCount ?? 0;
        this.loadMessages(activeConversation.id);
        this.subscribeToChannel(activeConversation.id);
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: err => {
        console.error('Failed to load active conversation', err);
        this.isLoading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Chat Unavailable',
          detail: 'Unable to load your conversation right now.',
        });
        this.cdr.detectChanges();
      },
    });
  }

  /** Initial load — fetches the latest 50 messages (no cursor). */
  private loadMessages(conversationId: string): void {
    this.chatApi.getMessages(conversationId).subscribe({
      next: res => {
        this.messages = res.messages;
        this.hasMore = res.hasMore;
        this.oldestMessageId = res.messages[0]?.id;
        this.shouldScrollToBottom = true;
        this.cdr.detectChanges();
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Messages Unavailable',
          detail: 'Unable to load chat messages right now.',
        });
      },
    });
  }

  /** Loads the next batch of older messages using the current oldest message as the cursor. */
  loadPreviousMessages(): void {
    if (!this.conversation || !this.hasMore || this.isLoadingOlderMessages || !this.oldestMessageId)
      return;

    this.isLoadingOlderMessages = true;
    const previousScrollHeight = this.chatBody?.nativeElement?.scrollHeight ?? 0;
    const cursorId = this.oldestMessageId;

    this.chatApi.getMessages(this.conversation.id, cursorId).subscribe({
      next: res => {
        this.messages = [...res.messages, ...this.messages];
        this.hasMore = res.hasMore;
        // Update cursor to the oldest message now in view
        this.oldestMessageId = res.messages[0]?.id ?? this.oldestMessageId;
        this.isLoadingOlderMessages = false;
        this.cdr.detectChanges();

        requestAnimationFrame(() => {
          if (this.chatBody?.nativeElement) {
            const newScrollHeight = this.chatBody.nativeElement.scrollHeight;
            this.chatBody.nativeElement.scrollTop = newScrollHeight - previousScrollHeight;
          }
        });
      },
      error: err => {
        console.error('Failed to load older messages', err);
        this.isLoadingOlderMessages = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Messages Unavailable',
          detail: 'Unable to load older chat messages right now.',
        });
        this.cdr.detectChanges();
      },
    });
  }

  sendMessage(): void {
    if (!this.conversation || this.isBlocked) return;
    const body = this.newMessage.trim();
    if (!body && this.selectedFiles.length === 0) return;

    this.isSending = true;
    this.chatApi
      .sendMessage(
        this.conversation.id,
        body,
        this.selectedFiles.length > 0 ? this.selectedFiles : undefined
      )
      .subscribe({
        next: message => {
          this.upsertMessage(message);
          this.newMessage = '';
          this.selectedFiles = [];
          this.isSending = false;
          this.cdr.detectChanges();
          // Own sent message — always scroll to bottom
          this.scrollToBottomDeferred();
          this.focusInput();
        },
        error: err => {
          console.error('Failed to send message', err);
          this.isSending = false;
          this.messageService.add({
            severity: 'error',
            summary: 'Send Failed',
            detail: err.error?.message || 'Unable to send your message right now.',
          });
          this.cdr.detectChanges();
        },
      });
  }

  onFileSelect(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files) {
      this.selectedFiles = Array.from(input.files);
    }
  }

  removeFile(index: number): void {
    this.selectedFiles.splice(index, 1);
  }

  getAttachmentUrl(url: string | undefined): string {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    const baseUrl = environment.apiUrl;
    return `${baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl}${url.startsWith('/') ? '' : '/'}${url}`;
  }

  isImageAttachment(attOrUrl: AttachmentDto | string | undefined): boolean {
    if (!attOrUrl) return false;
    if (typeof attOrUrl === 'object') {
      if (attOrUrl.mimeType?.startsWith('image/')) return true;
      if (
        attOrUrl.originalFilename &&
        /\.(jpg|jpeg|png|gif|webp)$/i.test(attOrUrl.originalFilename)
      )
        return true;
      if (attOrUrl.name && /\.(jpg|jpeg|png|gif|webp)$/i.test(attOrUrl.name)) return true;
      const url = attOrUrl.url;
      if (!url) return false;
      const cleanUrl = url.split('?')[0];
      return /\.(jpg|jpeg|png|gif|webp)$/i.test(cleanUrl);
    }
    const cleanUrl = attOrUrl.split('?')[0];
    return /\.(jpg|jpeg|png|gif|webp)$/i.test(cleanUrl);
  }

  getFileName(attOrUrl: AttachmentDto | string | undefined): string {
    if (!attOrUrl) return 'File Attachment';
    if (typeof attOrUrl === 'object') {
      if (attOrUrl.originalFilename) return attOrUrl.originalFilename;
      if (attOrUrl.name) return attOrUrl.name;
      return this.getFileName(attOrUrl.url);
    }
    const cleanUrl = attOrUrl.split('?')[0];
    const filename = cleanUrl.split('/').pop();
    return filename ? decodeURIComponent(filename) : 'File Attachment';
  }

  private subscribeToChannel(conversationId: string): void {
    this.cleanupSubscription();
    this.chatApi.getStream(conversationId).subscribe({
      next: streamInfo => {
        this.activeChannel = streamInfo.channel;
        this.transmitSub = this.transmitService
          .subscribe<TransmitPayload>(streamInfo.channel)
          .subscribe({
            next: payload => {
              this.handlePayload(payload);
            },
            error: error => {
              console.error('Chat stream subscription failed', error);
            },
          });
      },
      error: err => console.error('Failed to subscribe to stream', err),
    });
  }

  private handlePayload(payload: TransmitPayload): void {
    if (!this.messages) {
      this.messages = [];
    }

    if ('type' in payload && payload.type === 'read_receipt') {
      for (const msg of this.messages) {
        if (msg.direction === MessageDirection.OUTBOUND && !msg.isRead) {
          msg.isRead = true;
          msg.readAt = (payload as ReadReceiptPayload).readAt;
        }
      }
      this.cdr.detectChanges();
      return;
    }

    const message = payload as MessageDto;
    if (this.upsertMessage(message)) {
      // OUTBOUND = customer sent it (echoed back), INBOUND = agent replied
      // For agent replies (INBOUND), only auto-scroll if customer is near bottom
      const isAgentReply = message.direction === MessageDirection.INBOUND;
      const wasNearBottom = isAgentReply ? this.isNearBottom() : true;

      this.cdr.detectChanges();

      if (wasNearBottom) {
        this.scrollToBottomDeferred();
      }

      if (message.direction === MessageDirection.OUTBOUND) {
        if (this.isOpen) {
          this.chatApi.markAsRead(message.conversationId).subscribe();
        } else {
          this.unreadCount++;
        }
      }
    } else {
      this.cdr.detectChanges();
    }
  }

  private upsertMessage(message: MessageDto): boolean {
    const index = this.messages.findIndex(m => m.id === message.id);
    if (index >= 0) {
      this.messages[index] = message;
      return false;
    }

    this.messages.push(message);
    return true;
  }

  private cleanupSubscription(): void {
    if (this.transmitSub) {
      this.transmitSub.unsubscribe();
      this.transmitSub = null;
    }
    if (this.activeChannel) {
      this.transmitService.unsubscribe(this.activeChannel);
      this.activeChannel = null;
    }
  }

  private scrollToBottom(): void {
    const el = this.chatBody?.nativeElement;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }

  /**
   * Defers the scroll-to-bottom until after the browser completes layout and paint.
   * setTimeout(0) ensures scrollHeight reflects the newly rendered message bubble.
   */
  private scrollToBottomDeferred(): void {
    setTimeout(() => {
      this.scrollToBottom();
    }, 0);
  }
}
