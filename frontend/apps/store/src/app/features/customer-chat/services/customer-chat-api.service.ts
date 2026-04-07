import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import type { ConversationDto, MessageDto, Meta } from '@pentacore/models';
import { Observable, map } from 'rxjs';

type ActiveConversationResponse = ConversationDto | { blocked: true };

interface MessagePageResponse {
  meta: Meta;
  data: MessageDto[];
}

@Injectable({
  providedIn: 'root',
})
export class CustomerChatApiService {
  private http = inject(HttpClient);

  getMyActiveConversation(): Observable<ActiveConversationResponse> {
    return this.http.get<ActiveConversationResponse>('conversations/my-active');
  }

  getMessages(
    conversationId: string,
    page = 1
  ): Observable<{ messages: MessageDto[]; meta: Meta }> {
    return this.http
      .get<MessagePageResponse>(`conversations/${conversationId}/messages`, {
        params: { page: page.toString() },
      })
      .pipe(map((res) => ({ messages: res.data, meta: res.meta })));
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
