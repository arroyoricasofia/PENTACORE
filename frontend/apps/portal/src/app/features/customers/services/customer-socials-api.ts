import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  CustomerSocialCreateRequest,
  CustomerSocialUpdateRequest,
} from '@pentacore/validators';
import { Observable } from 'rxjs';
import { CustomerSocial } from '@pentacore/models'

@Injectable({
  providedIn: 'root',
})
export class CustomerSocialsApiService {
  private http = inject(HttpClient);

  create(customerId: string, dto: CustomerSocialCreateRequest) : Observable<CustomerSocial> {
    return this.http.post<CustomerSocial>(`customers/${customerId}/socials`, dto);
  }

  update(id: number, dto: CustomerSocialUpdateRequest) : Observable<CustomerSocial> {
    return this.http.patch<CustomerSocial>(`customer-socials/${id}`, dto);
  }

  delete(id: number) {
    return this.http.delete<void>(`customer-socials/${id}`);
  }
}
