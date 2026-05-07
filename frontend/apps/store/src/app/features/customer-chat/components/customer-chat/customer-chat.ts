import {
  Component,
  inject,
  OnInit,
  OnDestroy,
  ViewChild,
  ElementRef,
  AfterViewChecked,
  ChangeDetectorRef,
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
import { Subscription } from 'rxjs';
import {
  type ConversationDto,
  type MessageDto,
  type Meta,
  MessageDirection,
} from '@pentacore/models';
import { CustomerChatApiService } from '../../services/customer-chat-api.service';
import { CustomerChatLauncherService } from '../../services/customer-chat-launcher.service';
import { TransmitService } from '../../../../core/services/transmit.service';
import { environment } from '../../../../../environments/environment';

interface ReadReceiptPayload {
  type: 'read_receipt';
  conversationId: string;
  readAt: string;
}

type TransmitPayload = MessageDto | ReadReceiptPayload;
type ActiveConversationResponse = ConversationDto | { blocked: true };

function isBlockedConversation(
  value: ActiveConversationResponse
): value is { blocked: true } {
  return typeof value === 'object' && value !== null && 'blocked' in value && value.blocked === true;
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

  @ViewChild('chatBody') chatBody!: ElementRef<HTMLDivElement>;

  isOpen = false;
  isLoading = true;
  isSending = false;
  isBlocked = false;

  conversation: ConversationDto | null = null;
  messages: MessageDto[] = [];
  messagesMeta: Meta | null = null;
  unreadCount = 0;
  newMessage = '';
  selectedFiles: File[] = [];

  private transmitSub: Subscription | null = null;
  private activeChannel: string | null = null;
  private shouldScrollToBottom = false;
  private currentPage = 1;
  isLoadingOlderMessages = false;
  private lastHandledOpenRequestId = 0;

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
  }

  ngAfterViewChecked(): void {
    if (this.shouldScrollToBottom) {
      this.scrollToBottom();
      this.shouldScrollToBottom = false;
    }
  }

  ngOnDestroy(): void {
    this.openFromMenuEffect.destroy();
    this.cleanupSubscription();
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
  }

  private openChat(): void {
    this.isOpen = true;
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
          this.messagesMeta = null;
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
      error: (err) => {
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

  private loadMessages(conversationId: string): void {
    this.chatApi.getMessages(conversationId, 1).subscribe({
      next: (res) => {
        this.messages = Array.isArray(res.messages) ? res.messages : [];
        this.messagesMeta = res.meta;
        this.currentPage = 1;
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

  get hasMoreMessages(): boolean {
    if (!this.messagesMeta) return false;
    return this.currentPage < this.messagesMeta.lastPage;
  }

  loadPreviousMessages(): void {
    if (!this.conversation || !this.hasMoreMessages || this.isLoadingOlderMessages) return;

    this.isLoadingOlderMessages = true;
    const previousScrollHeight = this.chatBody?.nativeElement?.scrollHeight ?? 0;
    this.currentPage++;

    this.chatApi.getMessages(this.conversation.id, this.currentPage).subscribe({
      next: (res) => {
        const previous = Array.isArray(this.messages) ? this.messages : [];
        const olderMessages = Array.isArray(res.messages) ? res.messages : [];
        this.messages = [...olderMessages, ...previous];
        this.messagesMeta = res.meta;
        this.isLoadingOlderMessages = false;
        this.cdr.detectChanges();

        requestAnimationFrame(() => {
          if (this.chatBody?.nativeElement) {
            const newScrollHeight = this.chatBody.nativeElement.scrollHeight;
            this.chatBody.nativeElement.scrollTop = newScrollHeight - previousScrollHeight;
          }
        });
      },
      error: (err) => {
        console.error('Failed to load older messages', err);
        this.isLoadingOlderMessages = false;
        this.currentPage--;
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
      .sendMessage(this.conversation.id, body, this.selectedFiles.length > 0 ? this.selectedFiles : undefined)
      .subscribe({
        next: (message) => {
          this.upsertMessage(message);
          this.shouldScrollToBottom = true;
          this.newMessage = '';
          this.selectedFiles = [];
          this.isSending = false;
          this.cdr.detectChanges();
        },
        error: (err) => {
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

  getAttachmentUrl(url: string): string {
    if (!url) return '';
    if (url.startsWith('http')) return url;
    const baseUrl = environment.apiUrl;
    return `${baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl}${url.startsWith('/') ? '' : '/'}${url}`;
  }

  isImageAttachment(url: string): boolean {
    if (!url) return false;
    const cleanUrl = url.split('?')[0];
    return /\.(jpg|jpeg|png|gif|webp)$/i.test(cleanUrl);
  }

  private subscribeToChannel(conversationId: string): void {
    this.cleanupSubscription();
    this.chatApi.getStream(conversationId).subscribe({
      next: (streamInfo) => {
        this.activeChannel = streamInfo.channel;
        this.transmitSub = this.transmitService
          .subscribe<TransmitPayload>(streamInfo.channel)
          .subscribe({
            next: (payload) => {
              this.handlePayload(payload);
            },
            error: (error) => {
              console.error('Chat stream subscription failed', error);
            },
          });
      },
      error: (err) => console.error('Failed to subscribe to stream', err),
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
      this.shouldScrollToBottom = true;

      if (message.direction === MessageDirection.OUTBOUND) {
        if (this.isOpen) {
          this.chatApi.markAsRead(message.conversationId).subscribe();
        } else {
          this.unreadCount++;
        }
      }
    }
    this.cdr.detectChanges();
  }

  private upsertMessage(message: MessageDto): boolean {
    const index = this.messages.findIndex((m) => m.id === message.id);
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
    if (this.chatBody?.nativeElement) {
      const el = this.chatBody.nativeElement;
      el.scrollTop = el.scrollHeight;
    }
  }
}
