import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import type { ConversationDto, MessageDto } from '@pentacore/models';
import { Observable } from 'rxjs';

type ActiveConversationResponse = ConversationDto | { blocked: true };

@Injectable({
  providedIn: 'root',
})
export class CustomerChatApiService {
  private http = inject(HttpClient);

  getMyActiveConversation(): Observable<ActiveConversationResponse> {
    return this.http.get<ActiveConversationResponse>('conversations/my-active');
  }

  /**
   * Fetches the latest 50 messages. If `before` (a message ID) is provided,
   * fetches the 50 messages immediately older than that message.
   * Returned in chronological order (oldest first).
   */
  getMessages(
    conversationId: string,
    before?: string
  ): Observable<{ messages: MessageDto[]; hasMore: boolean }> {
    const params: Record<string, string> = {};
    if (before) params['before'] = before;

    return this.http
      .get<{ messages: MessageDto[]; hasMore: boolean }>(`conversations/${conversationId}/messages`, { params });
  }

  sendMessage(
    conversationId: string,
    body: string,
    files?: File[]
  ): Observable<MessageDto> {
    const formData = new FormData();
    if (body.trim()) {
      formData.append('body', body.trim());
    }

    if (files) {
      for (const file of files) {
        formData.append('attachments', file);
      }
    }

    return this.http.post<MessageDto>(
      `conversations/${conversationId}/messages`,
      formData
    );
  }

  markAsRead(conversationId: string): Observable<unknown> {
    return this.http.patch(
      `conversations/${conversationId}/messages/read`,
      {}
    );
  }

  getStream(
    conversationId: string
  ): Observable<{ channel: string }> {
    return this.http.get<{ channel: string }>(
      `conversations/${conversationId}/stream`
    );
  }
}
