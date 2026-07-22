import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface CustomerNoteResponse {
  data: {
    userId: string;
    note: string | null;
    noteUpdatedBy: string | null;
    noteUpdatedAt: string | null;
    noteAuthor: {
      id: string;
      name: string;
      email: string;
    } | null;
  } | boolean;
}

@Injectable({
  providedIn: 'root',
})
export class CustomerNotesApiService {
  private http = inject(HttpClient);
  private base = 'customer-notes';

  update(userId: string, note: string | null): Observable<CustomerNoteResponse> {
    return this.http.patch<CustomerNoteResponse>(`${this.base}/${userId}`, { note });
  }

  delete(userId: string): Observable<CustomerNoteResponse> {
    return this.http.delete<CustomerNoteResponse>(`${this.base}/${userId}`);
  }
}
