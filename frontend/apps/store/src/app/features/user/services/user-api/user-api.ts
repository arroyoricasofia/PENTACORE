import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Address, User } from '@pentacore/models';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class UserApi {
  private http = inject(HttpClient);

  getAddresses(userId: string): Observable<Address[]> {
    return this.http.get<Address[]>(`customers/${userId}/addresses`);
  }

  getCustomer(userId: string): Observable<{ data: User }> {
    return this.http.get<{ data: User }>(`customers/${userId}`);
  }
}
