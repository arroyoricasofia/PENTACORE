import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { User } from '@pentacore/models';
import { Observable } from 'rxjs';

interface CreateAccountRequestBase {
  firstName: string;
  lastName: string;
  email: string;
  role: number;
  isActive: boolean;
}

interface ManualPasswordFields {
  passwordMode: 'manual';
  password: string;
  confirmPassword: string;
}

interface SystemPasswordFields {
  passwordMode: 'system';
}

export type CreateAccountRequest = CreateAccountRequestBase &
  (ManualPasswordFields | SystemPasswordFields);

export interface CreateAccountResponse extends User {
  password: string;
}

@Injectable({
  providedIn: 'root',
})
export class AccountsCreateApi {
  private http = inject(HttpClient);
  private base = 'employees';

  createAccount(request: CreateAccountRequest): Observable<CreateAccountResponse> {
    const body: Record<string, unknown> = {
      firstName: request.firstName,
      lastName: request.lastName,
      email: request.email,
      role: request.role,
      isActive: request.isActive,
    };

    if (request.passwordMode === 'manual') {
      body['password'] = request.password;
      body['confirmPassword'] = request.confirmPassword;
    }

    return this.http.post<CreateAccountResponse>(this.base, body);
  }

  updateAccount(id: string, body: Record<string, unknown>): Observable<CreateAccountResponse> {
    return this.http.patch<CreateAccountResponse>(`${this.base}/${id}`, body);
  }
}
