import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import {Sso, User} from '@pentacore/models';
import {
  ChangePasswordRequest,
  LoginRequest,
  RegisterRequest,
  UpdateCustomerRequest,
} from '@pentacore/validators';
import { map, Observable } from 'rxjs';
import {createParams} from '../../../shared/utils/create-params';


@Injectable({
  providedIn: 'root',
})
export class AuthApiService {
  private http = inject(HttpClient);

  register(dto: RegisterRequest): Observable<{ message: string; user: User }> {
    return this.http.post<{ message: string; user: User }>('register', dto);
  }

  login(dto: LoginRequest): Observable<{ message: string; user: User }> {
    return this.http.post<{ message: string; user: User }>('customer/login', dto);
  }

  logout(): Observable<{ message: string }> {
    return this.http.post<{ message: string }>('logout', {});
  }

  me(): Observable<User> {
    return this.http.get<User>('me');
  }

  getCsrfToken() {
    return this.http.get('csrf-token');
  }

  status(): Observable<{ authenticated: boolean; user: User | null }> {
    return this.http.get<{ authenticated: boolean; user: User | null }>('auth/status')
  }

  sendResetPasswordEmail(email: string): Observable<null> {
    return this.http.get<null>(`auth/reset-password-email/${email}`)
  }

  resetPassword(email: string, token: string): Observable<null> {
    const httpParams = createParams({email: email, token: token});
    return this.http.patch<null>('auth/reset-password', { params: httpParams })
  }

  validateResetToken(token: string): Observable<null> {
    const httpParams = createParams({ token });
    return this.http.get<null>('auth/validate-reset-token', { params: httpParams })
  }

  changePassword(dto: ChangePasswordRequest): Observable<void> {
    return this.http.patch<void>('change-password', dto);
  }

  updateProfile(id: string, dto: UpdateCustomerRequest): Observable<User> {
    return this.http
      .patch<User | { data: User }>(`customers/${id}`, dto)
      .pipe(map((res) => (res && 'data' in res ? res.data : res)));
  }

  getRedirectUrl(provider: string): Observable<string> {
    return this.http.get<string>(`${provider}/redirect`);
  }

  callback(provider: string): Observable<{ message: string; userSso: Sso }> {
    return this.http.get<{ message: string; userSso: Sso }>(`${provider}/callback`);
  }
}
