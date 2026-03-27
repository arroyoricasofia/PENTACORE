import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import {Sso, User} from '@pentacore/models';
import {
  ChangePasswordRequest,
  LoginRequest,
  RegisterRequest,
} from '@pentacore/validators';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class AuthApiService {
  private http = inject(HttpClient);

  register(dto: RegisterRequest): Observable<{ message: string; user: User }> {
    return this.http.post<{ message: string; user: User }>('register', dto);
  }

  login(dto: LoginRequest): Observable<{ message: string; user: User }> {
    return this.http.post<{ message: string; user: User }>('root/login', dto);
  }

  logout(): Observable<{ message: string }> {
    return this.http.post<{ message: string }>('logout', {});
  }

  me(): Observable<User> {
    return this.http.get<User>('me');
  }

  status(): Observable<{ authenticated: boolean; user: User | null }> {
    return this.http.get<{ authenticated: boolean; user: User | null }>('auth/status')
  }

  getCsrfToken() {
    return this.http.get('csrf-token');
  }

  changePassword(dto: ChangePasswordRequest): Observable<void> {
    return this.http.patch<void>('change-password', dto);
  }

  getRedirectUrl(provider: string): Observable<string> {
    return this.http.get<string>(`${provider}/redirect`);
  }

  callback(provider: string): Observable<{ message: string; userSso: Sso }> {
    return this.http.get<{ message: string; userSso: Sso }>(`${provider}/callback`);
  }
}
