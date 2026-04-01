import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  ConversationsIndexRequest,
  CreateConversationRequest,
  CreateMessageRequest,
} from '@pentacore/validators';
import {
  type ConversationDto,
  type MessageDto,
  type AttachmentDto,
  Meta,
} from '@pentacore/models';
import { Observable, map } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';

interface ConversationPageResponse {
  meta: Meta;
  data: ConversationDto[];
}

interface MessagePageResponse {
  meta: Meta;
  data: MessageDto[];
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

  // ─── Messages ───────────────────────────────────────────────

  getMessages(
    conversationId: string,
    page = 1
  ): Observable<{ messages: MessageDto[]; meta: Meta }> {
    const httpParams = createParams({ page });
    return this.http
      .get<MessagePageResponse>(`${this.base}/${conversationId}/messages`, { params: httpParams })
      .pipe(map(res => ({ messages: res.data, meta: res.meta })));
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
}

interface StreamResponse {
  channel: string;
}
