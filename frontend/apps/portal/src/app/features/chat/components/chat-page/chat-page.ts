import { Title } from '@angular/platform-browser';
import {
  Component,
  OnInit,
  OnDestroy,
  inject,
  ChangeDetectorRef,
  ViewChild,
  ElementRef,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { BadgeModule } from 'primeng/badge';
import { TooltipModule } from 'primeng/tooltip';
import { SkeletonModule } from 'primeng/skeleton';
import { ToastModule } from 'primeng/toast';
import { MenuModule } from 'primeng/menu';
import { ImageModule } from 'primeng/image';
import { MessageService, type MenuItem } from 'primeng/api';
import { Subscription } from 'rxjs';
import {
  type ConversationDto,
  type MessageDto,
  ConversationChannel,
  MessageDirection,
  type Meta,
  AttachmentDto,
} from '@pentacore/models';
import { ChatApiService } from '../../services/chat-api';
import { PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { TransmitService } from '../../../../shared/services/transmit.service';
import { environment } from '../../../../../environments/environment';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

interface TransmitMessagePayload extends MessageDto {
  type?: string;
}

interface ReadReceiptPayload {
  type: 'read_receipt';
  conversationId: string;
  readAt: string;
}

interface TypingPayload {
  type: 'typing';
  conversationId: string;
  userId: string;
  name: string;
  isTyping: boolean;
}

type TransmitPayload = TransmitMessagePayload | ReadReceiptPayload | TypingPayload;

@Component({
  selector: 'app-chat-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    InputGroupModule,
    InputGroupAddonModule,
    ButtonModule,
    InputTextModule,
    BadgeModule,
    TooltipModule,
    SkeletonModule,
    ToastModule,
    MenuModule,
    ImageModule,
  ],
  providers: [MessageService],
  templateUrl: './chat-page.html',
  styleUrl: './chat-page.scss',
})
export class ChatPage implements OnInit, OnDestroy {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private chatApi = inject(ChatApiService);
  private transmitService = inject(TransmitService);
  private messageService = inject(MessageService);
  private cdr = inject(ChangeDetectorRef);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  @ViewChild('messageContainer') messageContainer!: ElementRef<HTMLDivElement>;
  @ViewChild('messageInput') messageInput?: ElementRef<HTMLInputElement>;

  private focusInput(): void {
    setTimeout(() => {
      this.messageInput?.nativeElement?.focus();
    }, 100);
  }

  // State
  conversations: ConversationDto[] = [];
  conversationsMeta: Meta | null = null;
  selectedConversation: ConversationDto | null = null;

  messages: MessageDto[] = [];
  messagesMeta: Meta | null = null;
  isLoadingConversations = true;
  isLoadingMessages = false;
  isSending = false;

  newMessage = '';
  searchQuery = '';
  selectedTab: 'all' | 'pinned' = 'all';
  selectedFiles: File[] = [];

  // Sender names cache and UI states
  senderNames: Record<string, string> = {};
  loadingSenderNames: Record<string, boolean> = {};
  showSenderNames: Record<string, boolean> = {};

  // Typing indicators state
  typingUsers: string[] = [];
  private typingTimeouts = new Map<string, ReturnType<typeof setTimeout>>();
  private lastTypingSent: number | null = null;
  private stopTypingTimeout: ReturnType<typeof setTimeout> | null = null;

  private transmitSub: Subscription | null = null;
  private globalSub: Subscription | null = null;
  private activeChannel: string | null = null;
  private readonly GLOBAL_CHANNEL = 'admin/conversations/events';
  private oldestMessageId: string | undefined = undefined;
  hasMore = false;
  isLoadingOlderMessages = false;

  /** Returns true when the message list is scrolled within 100px of the bottom. */
  private isNearBottom(): boolean {
    const el = this.messageContainer?.nativeElement;
    if (!el) return true;
    return el.scrollHeight - el.scrollTop - el.clientHeight < 100;
  }

  readonly ConversationChannel = ConversationChannel;
  readonly MessageDirection = MessageDirection;
  readonly skeletonItems = Array(6);

  // Three-dots menu items for the hovered conversation
  conversationMenuItems: MenuItem[] = [];
  activeMenuConversation: ConversationDto | null = null;

  // Cache previously loaded messages for immediate display
  messagesCache = new Map<
    string,
    { messages: MessageDto[]; hasMore: boolean; oldestId: string | undefined }
  >();

  ngOnInit(): void {
    this.titleService.setTitle(`Chat | ${this.brandThemeService.companyName()}`);
    this.loadConversations();
    this.subscribeToGlobalChannel();
  }

  ngOnDestroy(): void {
    this.unsubscribeFromChannel();
    if (this.globalSub) {
      this.globalSub.unsubscribe();
      this.globalSub = null;
    }
    this.transmitService.unsubscribe(this.GLOBAL_CHANNEL);
  }

  // ── Conversations ──────────────────────────────────────────

  loadConversations(): void {
    this.isLoadingConversations = true;
    this.chatApi.getConversations().subscribe({
      next: res => {
        this.conversations = res?.conversations || [];
        this.conversationsMeta = res?.meta || null;
        this.isLoadingConversations = false;
        this.cdr.detectChanges();
      },
      error: err => {
        console.error('Failed to load conversations', err);
        this.isLoadingConversations = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load conversations',
        });
        this.cdr.detectChanges();
      },
    });
  }

  selectConversation(conversation: ConversationDto): void {
    if (this.selectedConversation?.id === conversation.id) return;

    // Cache current conversation before switching
    if (this.selectedConversation) {
      this.messagesCache.set(this.selectedConversation.id, {
        messages: this.messages,
        hasMore: this.hasMore,
        oldestId: this.oldestMessageId,
      });
    }

    // Optimistic unread reset
    conversation.unreadCount = 0;

    // Clear typing indicators
    this.typingUsers = [];
    this.typingTimeouts.forEach(t => clearTimeout(t));
    this.typingTimeouts.clear();
    if (this.stopTypingTimeout) {
      clearTimeout(this.stopTypingTimeout);
      this.stopTypingTimeout = null;
    }
    this.lastTypingSent = null;

    this.selectedConversation = conversation;

    if (this.messagesCache.has(conversation.id)) {
      // Immediate load from cache (Stale-While-Revalidate)
      const cached = this.messagesCache.get(conversation.id)!;
      this.messages = cached.messages;
      this.hasMore = cached.hasMore;
      this.oldestMessageId = cached.oldestId;
      this.cdr.detectChanges();
      this.scrollToBottomDeferred();
      this.loadMessages(conversation.id, undefined, true); // Silent background fetch
    } else {
      // First time loading - show skeletons
      this.messages = [];
      this.hasMore = false;
      this.oldestMessageId = undefined;
      this.loadMessages(conversation.id, undefined, false);
    }

    this.subscribeToChannel(conversation.id);
    this.markAsRead(conversation.id);
    this.focusInput();
  }

  getConversationName(conversation: ConversationDto): string {
    const conv = conversation as unknown as Record<string, unknown>;
    if (conv['customer'] && typeof conv['customer'] === 'object') {
      const customer = conv['customer'] as Record<string, unknown>;
      const first = (customer['firstName'] as string) ?? '';
      const last = (customer['lastName'] as string) ?? '';
      const full = `${first} ${last}`.trim();
      if (full) return full;
    }
    if (conversation.externalSenderName) {
      return conversation.externalSenderName;
    }
    if (conversation.externalSenderId) {
      return `FB User ${conversation.externalSenderId.slice(-6)}`;
    }
    return 'Unknown Contact';
  }

  getChannelIcon(channel: ConversationChannel): string {
    return channel === ConversationChannel.FACEBOOK ? 'pi pi-facebook' : 'pi pi-comments';
  }

  get pinnedCount(): number {
    return (this.conversations || []).filter(c => c.isPinned).length;
  }

  get totalAllCount(): number {
    return (this.conversations || []).length;
  }

  setTab(tab: 'all' | 'pinned'): void {
    if (this.selectedTab === tab) return;
    this.selectedTab = tab;
    this.cdr.detectChanges();
  }

  get filteredConversations(): ConversationDto[] {
    let list = this.conversations || [];
    if (this.selectedTab === 'pinned') {
      list = list.filter(c => c.isPinned);
    }
    if (!this.searchQuery.trim()) return list;
    const query = this.searchQuery.toLowerCase();
    return list.filter(c => this.getConversationName(c).toLowerCase().includes(query));
  }

  // ── Messages ───────────────────────────────────────────────

  loadMessages(conversationId: string, before?: string, silent = false): void {
    if (!silent) {
      this.isLoadingMessages = true;
    }

    this.chatApi.getMessages(conversationId, before).subscribe({
      next: res => {
        if (this.selectedConversation?.id === conversationId) {
          if (!before) {
            if (silent && this.messages.length > 0) {
              const existingIds = new Set(this.messages.map(m => m.id));
              const newMessages = res.messages.filter(m => !existingIds.has(m.id));

              if (newMessages.length > 0) {
                this.messages = [...this.messages, ...newMessages];
                this.cdr.detectChanges();
                this.scrollToBottomDeferred();
              } else {
                this.cdr.detectChanges();
              }
            } else {
              // Fresh load — replace the list and scroll to bottom after render
              this.messages = res.messages;
              this.hasMore = res.hasMore;
              this.oldestMessageId = res.messages[0]?.id;
              if (!silent) {
                this.isLoadingMessages = false;
              }
              this.cdr.detectChanges();
              // Scroll after detectChanges has flushed the messages into the DOM
              this.scrollToBottomDeferred();
              return;
            }
          } else {
            this.cdr.detectChanges();
          }
          if (!silent) {
            this.isLoadingMessages = false;
          }
        } else {
          // User switched away — update cache
          if (!before) {
            const cached = this.messagesCache.get(conversationId);
            this.messagesCache.set(conversationId, {
              messages: res.messages,
              hasMore: res.hasMore,
              oldestId: cached?.oldestId ?? res.messages[0]?.id,
            });
          }
        }
      },
      error: err => {
        console.error('Failed to load messages', err);
        if (this.selectedConversation?.id === conversationId) {
          if (!silent) {
            this.isLoadingMessages = false;
          }
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to load messages',
          });
          this.cdr.detectChanges();
        }
      },
    });
  }

  get hasMoreMessages(): boolean {
    return this.hasMore;
  }

  loadPreviousMessages(): void {
    if (
      !this.selectedConversation ||
      !this.hasMore ||
      this.isLoadingOlderMessages ||
      !this.oldestMessageId
    )
      return;

    this.isLoadingOlderMessages = true;
    const previousScrollHeight = this.messageContainer?.nativeElement?.scrollHeight ?? 0;
    const cursorId = this.oldestMessageId;

    this.chatApi.getMessages(this.selectedConversation.id, cursorId).subscribe({
      next: res => {
        this.messages = [...res.messages, ...this.messages];
        this.hasMore = res.hasMore;
        // Advance cursor to the oldest message now in view
        this.oldestMessageId = res.messages[0]?.id ?? this.oldestMessageId;
        this.isLoadingOlderMessages = false;
        this.cdr.detectChanges();

        // Preserve scroll position after prepending older messages
        requestAnimationFrame(() => {
          if (this.messageContainer?.nativeElement) {
            const newScrollHeight = this.messageContainer.nativeElement.scrollHeight;
            this.messageContainer.nativeElement.scrollTop = newScrollHeight - previousScrollHeight;
          }
        });
      },
      error: err => {
        console.error('Failed to load older messages', err);
        this.isLoadingOlderMessages = false;
        this.cdr.detectChanges();
      },
    });
  }

  sendMessage(): void {
    if (!this.selectedConversation) return;
    const body = this.newMessage.trim();
    if (!body && this.selectedFiles.length === 0) return;

    this.isSending = true;
    this.chatApi
      .sendMessage(
        this.selectedConversation.id,
        { body: body || undefined },
        this.selectedFiles.length > 0 ? this.selectedFiles : undefined
      )
      .subscribe({
        next: () => {
          this.newMessage = '';
          this.selectedFiles = [];
          this.isSending = false;
          this.sendStopTyping();
          this.cdr.detectChanges();
          this.focusInput();
        },
        error: err => {
          console.error('Failed to send message', err);
          this.isSending = false;
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to send message',
          });
          this.cdr.detectChanges();
        },
      });
  }

  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files) {
      this.selectedFiles = Array.from(input.files);
    }
  }

  removeFile(index: number): void {
    this.selectedFiles.splice(index, 1);
  }

  markAsRead(conversationId: string): void {
    this.chatApi.markAsRead(conversationId).subscribe({
      next: res => {
        const conv = this.conversations.find(c => c.id === res.conversationId);
        if (conv) {
          conv.unreadCount = 0;
          this.cdr.detectChanges();
        }
      },
      error: err => console.error('Failed to mark as read', err),
    });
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

  getAttachmentUrl(url: string | undefined): string {
    if (!url) return '';
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    // Prefix with API URL if it's a relative path from the backend
    const baseUrl = environment.apiUrl;
    return `${baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl}${url.startsWith('/') ? '' : '/'}${url}`;
  }

  getFileName(attOrUrl: AttachmentDto | string | undefined): string {
    if (!attOrUrl) return 'Attachment';
    if (typeof attOrUrl === 'object') {
      if (attOrUrl.originalFilename) return attOrUrl.originalFilename;
      if (attOrUrl.name) return attOrUrl.name;
      return this.getFileName(attOrUrl.url);
    }
    const cleanUrl = attOrUrl.split('?')[0];
    const filename = cleanUrl.split('/').pop();
    return filename ? decodeURIComponent(filename) : 'Attachment';
  }

  // ── Transmit SSE ───────────────────────────────────────────

  private subscribeToChannel(conversationId: string): void {
    this.unsubscribeFromChannel();

    this.chatApi.getStream(conversationId).subscribe({
      next: streamInfo => {
        this.activeChannel = streamInfo.channel;
        this.transmitSub = this.transmitService
          .subscribe<TransmitPayload>(streamInfo.channel)
          .subscribe(payload => {
            this.handleTransmitPayload(payload);
          });
      },
      error: err => console.error('Failed to subscribe to stream', err),
    });
  }

  private unsubscribeFromChannel(): void {
    if (this.transmitSub) {
      this.transmitSub.unsubscribe();
      this.transmitSub = null;
    }
    if (this.activeChannel) {
      this.transmitService.unsubscribe(this.activeChannel);
      this.activeChannel = null;
    }
  }

  private handleTransmitPayload(payload: TransmitPayload): void {
    if ('type' in payload && payload.type === 'read_receipt') {
      this.handleReadReceipt(payload as ReadReceiptPayload);
      return;
    }

    if ('type' in payload && payload.type === 'typing') {
      this.handleTypingEvent(payload as TypingPayload);
      return;
    }

    // New message
    const message = payload as MessageDto;
    if (message.conversationId === this.selectedConversation?.id) {
      const exists = this.messages.some(m => m.id === message.id);
      if (!exists) {
        // For inbound (customer) messages, only auto-scroll if already at the bottom
        const wasNearBottom = message.direction === MessageDirection.INBOUND
          ? this.isNearBottom()
          : true; // always scroll for own outbound messages

        this.messages.push(message);
        this.cdr.detectChanges();

        if (wasNearBottom) {
          this.scrollToBottomDeferred();
        }

        if (message.direction === MessageDirection.INBOUND) {
          this.markAsRead(message.conversationId);
        }
      }
    } else {
      this.cdr.detectChanges();
    }
  }

  private handleReadReceipt(payload: ReadReceiptPayload): void {
    if (payload.conversationId === this.selectedConversation?.id) {
      for (const msg of this.messages) {
        if (msg.direction === MessageDirection.OUTBOUND && !msg.isRead) {
          msg.isRead = true;
          msg.readAt = payload.readAt;
        }
      }
    }
    this.cdr.detectChanges();
  }

  private scrollToBottom(): void {
    const el = this.messageContainer?.nativeElement;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }

  /**
   * Defers the scroll-to-bottom until after the browser has completed layout
   * and painted the new message bubble. Using setTimeout(0) here is intentional
   * — ngAfterViewChecked fires before the browser paint, so scrollHeight may
   * not yet include the newly rendered message row.
   */
  private scrollToBottomDeferred(): void {
    setTimeout(() => {
      this.scrollToBottom();
    }, 0);
  }

  // ── Global SSE ─────────────────────────────────────────────

  private subscribeToGlobalChannel(): void {
    this.globalSub = this.transmitService
      .subscribe<TransmitPayload>(this.GLOBAL_CHANNEL)
      .subscribe(payload => {
        this.handleGlobalEvent(payload);
      });
  }

  private handleGlobalEvent(payload: TransmitPayload): void {
    if (!this.conversations) {
      this.conversations = [];
    }

    if ('type' in payload && payload.type === 'read_receipt') {
      const receipt = payload as ReadReceiptPayload;
      const conv = this.conversations.find(c => c.id === receipt.conversationId);
      if (conv) {
        conv.unreadCount = 0;
        this.cdr.detectChanges();
      }
      return;
    }

    const message = payload as MessageDto;
    const existingIndex = this.conversations.findIndex(c => c.id === message.conversationId);

    if (existingIndex >= 0) {
      // Move conversation to the top
      const [conv] = this.conversations.splice(existingIndex, 1);

      // If inbound + not currently selected, increment unread
      if (
        message.direction === MessageDirection.INBOUND &&
        this.selectedConversation?.id !== conv.id
      ) {
        conv.unreadCount = (conv.unreadCount ?? 0) + 1;
      }

      this.conversations.unshift(conv);
      this.cdr.detectChanges();
    } else {
      // New conversation (e.g., first Facebook message) — fetch it
      this.chatApi.getConversation(message.conversationId).subscribe({
        next: newConv => {
          // Ensure it's a number. If the DB count query was slightly stale relative to the commit,
          // forcibly set it to 1 since we know this new conversation was just created by an inbound message.
          newConv.unreadCount = Number(newConv.unreadCount) || 0;
          if (
            message.direction === MessageDirection.INBOUND &&
            newConv.unreadCount === 0 &&
            this.selectedConversation?.id !== newConv.id
          ) {
            newConv.unreadCount = 1;
          }

          this.conversations.unshift(newConv);
          this.cdr.detectChanges();
        },
        error: err => console.error('Failed to fetch new conversation', err),
      });
    }
  }

  togglePinDirect(event: Event, conversation: ConversationDto): void {
    event.stopPropagation();
    this.togglePin(conversation);
  }

  openConversationMenu(event: Event, conversation: ConversationDto, menu: unknown): void {
    event.stopPropagation();
    this.activeMenuConversation = conversation;
    this.conversationMenuItems = this.getMenuItems(conversation);
    (menu as { toggle: (e: Event) => void }).toggle(event);
  }

  private getMenuItems(conversation: ConversationDto): MenuItem[] {
    const items: MenuItem[] = [
      {
        label: conversation.isPinned ? 'Unpin' : 'Pin conversation',
        icon: 'pi pi-thumbtack',
        command: () => this.togglePin(conversation),
      },
    ];

    if (this.authService.hasPermission(PermissionAction.CHAT_MANAGE)) {
      items.push({
        label: conversation.isBlocked ? 'Unblock' : 'Block',
        icon: conversation.isBlocked ? 'pi pi-unlock' : 'pi pi-ban',
        command: () => this.toggleBlock(conversation),
      });
    }

    return items;
  }

  togglePin(conversation: ConversationDto): void {
    const isCurrentlyPinned = !!conversation.isPinned;
    const action$ = isCurrentlyPinned
      ? this.chatApi.unpinConversation(conversation.id)
      : this.chatApi.pinConversation(conversation.id);

    // Optimistic update
    conversation.isPinned = !isCurrentlyPinned;
    if (this.selectedConversation?.id === conversation.id) {
      this.selectedConversation = {
        ...this.selectedConversation,
        isPinned: conversation.isPinned,
      };
    }
    this.cdr.detectChanges();

    action$.subscribe({
      next: res => {
        conversation.isPinned = res.isPinned;
        if (this.selectedConversation?.id === conversation.id) {
          this.selectedConversation = {
            ...this.selectedConversation,
            isPinned: res.isPinned,
          };
        }
        this.messageService.add({
          severity: 'success',
          summary: res.isPinned ? 'Pinned' : 'Unpinned',
          detail: `Conversation has been ${res.isPinned ? 'pinned' : 'unpinned'}.`,
        });
        this.cdr.detectChanges();
      },
      error: err => {
        console.error('Failed to update pin status', err);
        // Revert
        conversation.isPinned = isCurrentlyPinned;
        if (this.selectedConversation?.id === conversation.id) {
          this.selectedConversation = {
            ...this.selectedConversation,
            isPinned: isCurrentlyPinned,
          };
        }
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to update pin status.',
        });
        this.cdr.detectChanges();
      },
    });
  }

  toggleBlock(conversation: ConversationDto): void {
    const action$ = conversation.isBlocked
      ? this.chatApi.unblockConversation(conversation.id)
      : this.chatApi.blockConversation(conversation.id);

    // Optimistic update
    conversation.isBlocked = !conversation.isBlocked;
    if (this.selectedConversation?.id === conversation.id) {
      this.selectedConversation = {
        ...this.selectedConversation,
        isBlocked: conversation.isBlocked,
      };
    }
    this.cdr.detectChanges();

    action$.subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: conversation.isBlocked ? 'Blocked' : 'Unblocked',
          detail: `Conversation has been ${conversation.isBlocked ? 'blocked' : 'unblocked'}.`,
        });
      },
      error: () => {
        // Revert
        conversation.isBlocked = !conversation.isBlocked;
        if (this.selectedConversation?.id === conversation.id) {
          this.selectedConversation = {
            ...this.selectedConversation,
            isBlocked: conversation.isBlocked,
          };
        }
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to update block status.',
        });
        this.cdr.detectChanges();
      },
    });
  }

  toggleSenderName(messageId: string): void {
    this.showSenderNames[messageId] = !this.showSenderNames[messageId];
    if (this.showSenderNames[messageId] && !this.senderNames[messageId]) {
      this.fetchSenderName(messageId);
    }
  }

  fetchSenderName(messageId: string): void {
    if (!this.selectedConversation) return;
    this.loadingSenderNames[messageId] = true;
    this.cdr.markForCheck();

    this.chatApi.getSenderName(this.selectedConversation.id, messageId).subscribe({
      next: name => {
        this.senderNames[messageId] = name;
        this.loadingSenderNames[messageId] = false;
        this.cdr.markForCheck();
      },
      error: err => {
        console.error('Error getting sender name:', err);
        this.loadingSenderNames[messageId] = false;
        this.cdr.markForCheck();
      }
    });
  }

  onInputChange(): void {
    if (!this.selectedConversation) return;

    const now = Date.now();
    if (!this.lastTypingSent || now - this.lastTypingSent > 2500) {
      this.lastTypingSent = now;
      this.chatApi.sendTypingStatus(this.selectedConversation.id, true).subscribe({
        error: err => console.error('Failed to send typing status', err)
      });
    }

    if (this.stopTypingTimeout) {
      clearTimeout(this.stopTypingTimeout);
    }
    this.stopTypingTimeout = setTimeout(() => {
      this.sendStopTyping();
    }, 3000);
  }

  private sendStopTyping(): void {
    if (!this.selectedConversation) return;
    this.lastTypingSent = null;
    if (this.stopTypingTimeout) {
      clearTimeout(this.stopTypingTimeout);
      this.stopTypingTimeout = null;
    }
    this.chatApi.sendTypingStatus(this.selectedConversation.id, false).subscribe({
      error: err => console.error('Failed to send typing status', err)
    });
  }

  private handleTypingEvent(payload: TypingPayload): void {
    if (payload.conversationId !== this.selectedConversation?.id) return;
    if (payload.userId === this.authService.currentUser()?.id) return;

    const existingTimeout = this.typingTimeouts.get(payload.userId);
    if (existingTimeout) {
      clearTimeout(existingTimeout);
      this.typingTimeouts.delete(payload.userId);
    }

    if (payload.isTyping) {
      if (!this.typingUsers.includes(payload.name)) {
        this.typingUsers.push(payload.name);
      }
      const timeoutId = setTimeout(() => {
        this.removeTypingUser(payload.userId, payload.name);
      }, 5000);
      this.typingTimeouts.set(payload.userId, timeoutId);
    } else {
      this.removeTypingUser(payload.userId, payload.name);
    }
    this.cdr.detectChanges();
  }

  private removeTypingUser(userId: string, name: string): void {
    this.typingUsers = this.typingUsers.filter(n => n !== name);
    const timeoutId = this.typingTimeouts.get(userId);
    if (timeoutId) {
      clearTimeout(timeoutId);
      this.typingTimeouts.delete(userId);
    }
    this.cdr.detectChanges();
  }
}
