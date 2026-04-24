import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { CreateFacebookPageRequest, UpdateFacebookPageRequest } from '@pentacore/validators';

export interface FacebookPageDto {
  id: string;
  pageId: string;
  name: string | null;
  accessToken: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

@Injectable({
  providedIn: 'root',
})
export class FacebookPagesApiService {
  private http = inject(HttpClient);
  private base = 'facebook-pages';

  getAll(): Observable<FacebookPageDto[]> {
    return this.http.get<FacebookPageDto[]>(this.base);
  }

  get(id: string): Observable<FacebookPageDto> {
    return this.http.get<FacebookPageDto>(`${this.base}/${id}`);
  }

  create(dto: CreateFacebookPageRequest): Observable<FacebookPageDto> {
    return this.http.post<FacebookPageDto>(this.base, dto);
  }

  update(id: string, dto: UpdateFacebookPageRequest): Observable<FacebookPageDto> {
    return this.http.patch<FacebookPageDto>(`${this.base}/${id}`, dto);
  }

  delete(id: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
