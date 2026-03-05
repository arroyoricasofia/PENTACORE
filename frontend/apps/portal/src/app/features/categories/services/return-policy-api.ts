import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  ReturnPolicyCreateRequest,
} from '@pentacore/validators';
import { ReturnPolicy } from '@pentacore/models';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class ReturnPolicyApiService {
  private http = inject(HttpClient);
  private base = 'return-policies';

  getAll(): Observable<ReturnPolicy[]> {
    return this.http.get<ReturnPolicy[]>(this.base);
  }

  get(id: number): Observable<ReturnPolicy> {
    return this.http.get<ReturnPolicy>(`${this.base}/${id}`);
  }

  create(dto: ReturnPolicyCreateRequest): Observable<ReturnPolicy> {
    return this.http.post<ReturnPolicy>(this.base, dto);
  }

  update(id: number, dto: ReturnPolicyCreateRequest): Observable<ReturnPolicy> {
    return this.http.patch<ReturnPolicy>(`${this.base}/${id}`, dto);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
