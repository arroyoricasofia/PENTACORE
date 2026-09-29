import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  ConversationsIndexRequest,
  CreateConversationRequest,
  CreateMessageRequest,
} from '@pentacore/validators';
import { type ConversationDto, type MessageDto, type AttachmentDto, Meta } from '@pentacore/models';
import { Observable, map } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';

interface ConversationPageResponse {
  meta: Meta;
  data: ConversationDto[];
}

interface MessageCursorResponse {
  messages: MessageDto[];
  hasMore: boolean;
}

@Injectable({
  providedIn: 'root',
})
export class ChatApiService {
  private http = inject(HttpClient);
  private base = 'conversations';

  // ─── Conversations ──────────────────────────────────────────

  getConversations(
    params?: Partial<ConversationsIndexRequest>
  ): Observable<{ conversations: ConversationDto[]; meta: Meta }> {
    const httpParams = createParams(params);
    return this.http
      .get<ConversationPageResponse>(this.base, { params: httpParams })
      .pipe(map(res => ({ conversations: res.data, meta: res.meta })));
  }

  getConversation(id: string): Observable<ConversationDto> {
    return this.http.get<ConversationDto>(`${this.base}/${id}`);
  }

  createConversation(dto: CreateConversationRequest): Observable<ConversationDto> {
    return this.http.post<ConversationDto>(this.base, dto);
  }

  closeConversation(id: string): Observable<ConversationDto> {
    return this.http.patch<ConversationDto>(`${this.base}/${id}/close`, {});
  }

  blockConversation(id: string): Observable<ConversationDto> {
    return this.http.patch<ConversationDto>(`${this.base}/${id}/block`, {});
  }

  unblockConversation(id: string): Observable<ConversationDto> {
    return this.http.patch<ConversationDto>(`${this.base}/${id}/unblock`, {});
  }

  pinConversation(id: string): Observable<{ success: boolean; isPinned: boolean }> {
    return this.http.post<{ success: boolean; isPinned: boolean }>(`${this.base}/${id}/pin`, {});
  }

  unpinConversation(id: string): Observable<{ success: boolean; isPinned: boolean }> {
    return this.http.delete<{ success: boolean; isPinned: boolean }>(`${this.base}/${id}/pin`);
  }

  // ─── Messages ───────────────────────────────────────────────

  /**
   * Fetches the latest 50 messages. If `before` (a message ID) is provided,
   * fetches the 50 messages immediately older than that message.
   * Returned in chronological order (oldest first).
   */
  getMessages(conversationId: string, before?: string): Observable<MessageCursorResponse> {
    const params: Record<string, string> = {};
    if (before) params['before'] = before;

    return this.http.get<MessageCursorResponse>(`${this.base}/${conversationId}/messages`, {
      params,
    });
  }

  sendMessage(
    conversationId: string,
    dto: CreateMessageRequest,
    files?: File[]
  ): Observable<MessageDto> {
    const formData = new FormData();
    if (dto.body) {
      formData.append('body', dto.body);
    }
    if (files) {
      for (const file of files) {
        formData.append('attachments', file);
      }
    }
    return this.http.post<MessageDto>(`${this.base}/${conversationId}/messages`, formData);
  }

  markAsRead(conversationId: string): Observable<{ conversationId: string; markedCount: number }> {
    return this.http.patch<{ conversationId: string; markedCount: number }>(
      `${this.base}/${conversationId}/messages/read`,
      {}
    );
  }

  // ─── Attachments ────────────────────────────────────────────

  uploadAttachment(messageId: string, file: File): Observable<AttachmentDto> {
    const formData = new FormData();
    formData.append('attachment', file);
    return this.http.post<AttachmentDto>(`messages/${messageId}/attachments`, formData);
  }

  // ─── Stream ─────────────────────────────────────────────────

  getStream(conversationId: string): Observable<StreamResponse> {
    return this.http.get<StreamResponse>(`${this.base}/${conversationId}/stream`);
  }

  getSenderName(conversationId: string, messageId: string): Observable<string> {
    return this.http.get(`${this.base}/${conversationId}/get-sender/${messageId}`, {
      responseType: 'text',
    });
  }

  sendTypingStatus(conversationId: string, isTyping: boolean): Observable<void> {
    return this.http.post<void>(`${this.base}/${conversationId}/typing`, { isTyping });
  }
}

interface StreamResponse {
  channel: string;
}
