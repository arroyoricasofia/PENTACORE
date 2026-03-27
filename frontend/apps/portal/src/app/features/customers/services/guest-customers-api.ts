import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  GuestCustomerCreateRequest,
  GuestCustomerIndexRequest,
  GuestCustomerUpdateRequest,
} from '@pentacore/validators';
import { GuestCustomerIndexResponse, Meta, User } from '@pentacore/models';
import { map, Observable } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';

export interface GuestCustomerPageResponse {
  data: {
    meta: Meta;
    data: GuestCustomerIndexResponse[];
  };
}

@Injectable({
  providedIn: 'root',
})
export class GuestCustomersApiService {
  private http = inject(HttpClient);
  private base = 'guest-customers';

  getAll(params?: GuestCustomerIndexRequest): Observable<{ guestCustomers: GuestCustomerIndexResponse[]; meta: Meta }> {
    const httpParams = createParams(params);

    return this.http
      .get<GuestCustomerPageResponse>(this.base, { params: httpParams })
      .pipe(map(res => ({ guestCustomers: res.data.data, meta: res.data.meta })));
  }

  get(id: string): Observable<User> {
    return this.http.get<User>(`${this.base}/${id}`);
  }

  create(dto: GuestCustomerCreateRequest) {
    return this.http.post<User>(this.base, dto);
  }

  update(id: string, dto: GuestCustomerUpdateRequest) {
    return this.http.patch<User>(`${this.base}/${id}`, dto);
  }

  delete(id: string) {
    return this.http.delete<void>(`${this.base}/${id}`);
  }
}
