import {
  Component,
  inject,
  OnInit,
  OnDestroy,
  ViewChild,
  ElementRef,
  AfterViewChecked,
  ChangeDetectorRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { BadgeModule } from 'primeng/badge';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { Subscription } from 'rxjs';
import {
  type ConversationDto,
  type MessageDto,
  type Meta,
  MessageDirection,
} from '@pentacore/models';
import { CustomerChatApiService } from '../../services/customer-chat-api.service';
import { TransmitService } from '../../../../core/services/transmit.service';
import { environment } from '../../../../../environments/environment';

interface ReadReceiptPayload {
  type: 'read_receipt';
  conversationId: string;
  readAt: string;
}

type TransmitPayload = MessageDto | ReadReceiptPayload;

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
  ],
  templateUrl: './customer-chat.html',
  styleUrl: './customer-chat.scss',
})
export class CustomerChat implements OnInit, OnDestroy, AfterViewChecked {
  private chatApi = inject(CustomerChatApiService);
  private transmitService = inject(TransmitService);
  private cdr = inject(ChangeDetectorRef);

  @ViewChild('chatBody') chatBody!: ElementRef<HTMLDivElement>;

  isOpen = false;
  isLoading = true;
  isSending = false;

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

  readonly MessageDirection = MessageDirection;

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
    this.cleanupSubscription();
  }

  toggleChat(): void {
    this.isOpen = !this.isOpen;
    if (this.isOpen && this.conversation) {
      this.shouldScrollToBottom = true;
      if (this.unreadCount > 0) {
        this.unreadCount = 0;
        this.chatApi.markAsRead(this.conversation.id).subscribe();
      }
    }
  }

  closeChat(): void {
    this.isOpen = false;
  }

  // ── Data Loading ──────────────────────────────────────────

  private loadActiveConversation(): void {
    this.chatApi.getMyActiveConversation().subscribe({
      next: (conv) => {
        this.conversation = conv;
        this.unreadCount = conv.unreadCount ?? 0;
        this.loadMessages(conv.id);
        this.subscribeToChannel(conv.id);
        this.isLoading = false;
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.error('Failed to load active conversation', err);
        this.isLoading = false;
        this.cdr.detectChanges();
      },
    });
  }

  private loadMessages(conversationId: string): void {
    this.chatApi.getMessages(conversationId, 1).subscribe({
      next: (res) => {
        this.messages = res.messages;
        this.messagesMeta = res.meta;
        this.currentPage = 1;
        this.shouldScrollToBottom = true;
        this.cdr.detectChanges();
      },
      error: (err) => console.error('Failed to load messages', err),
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
        this.messages = [...res.messages, ...this.messages];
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
        this.cdr.detectChanges();
      },
    });
  }

  // ── Sending ───────────────────────────────────────────────

  sendMessage(): void {
    if (!this.conversation) return;
    const body = this.newMessage.trim();
    if (!body && this.selectedFiles.length === 0) return;

    this.isSending = true;
    this.chatApi
      .sendMessage(this.conversation.id, body, this.selectedFiles.length > 0 ? this.selectedFiles : undefined)
      .subscribe({
        next: () => {
          this.newMessage = '';
          this.selectedFiles = [];
          this.isSending = false;
          this.cdr.detectChanges();
        },
        error: (err) => {
          console.error('Failed to send message', err);
          this.isSending = false;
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
    // Prefix with API URL if it's a relative path from the backend
    const baseUrl = environment.apiUrl;
    return `${baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl}${url.startsWith('/') ? '' : '/'}${url}`;
  }

  isImageAttachment(url: string): boolean {
    if (!url) return false;
    const cleanUrl = url.split('?')[0];
    return /\.(jpg|jpeg|png|gif|webp)$/i.test(cleanUrl);
  }

  // ── Real-Time ─────────────────────────────────────────────

  private subscribeToChannel(conversationId: string): void {
    this.cleanupSubscription();
    this.chatApi.getStream(conversationId).subscribe({
      next: (streamInfo) => {
        this.activeChannel = streamInfo.channel;
        this.transmitSub = this.transmitService
          .subscribe<TransmitPayload>(streamInfo.channel)
          .subscribe((payload) => {
            this.handlePayload(payload);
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
    const exists = this.messages.some((m) => m.id === message.id);
    if (!exists) {
      this.messages.push(message);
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
