import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { AccessContext, Sso, User } from '@pentacore/models';
import {
  ChangePasswordRequest,
  LoginRequest,
  RegisterRequest,
  UpdateCustomerRequest,
} from '@pentacore/validators';
import { map, Observable } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';

export interface LoginResponse {
  message: string;
  user: User;
  accessContext: AccessContext;
  requiresTwoFactor?: never;
}

export interface TwoFactorRequiredResponse {
  requiresTwoFactor: true;
  user?: never;
}

export type AuthLoginResponse = LoginResponse | TwoFactorRequiredResponse;

@Injectable({
  providedIn: 'root',
})
export class AuthApiService {
  private http = inject(HttpClient);

  register(dto: RegisterRequest): Observable<{ message: string; user: User }> {
    return this.http.post<{ message: string; user: User }>('register', dto);
  }

  checkEmail(email: string): Observable<{ available: boolean }> {
    return this.http.post<{ available: boolean }>('auth/check-email', { email });
  }

  login(dto: LoginRequest): Observable<AuthLoginResponse> {
    return this.http.post<AuthLoginResponse>('customer/login', dto);
  }

  twoFactorChallenge(code: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>('auth/two-factor/challenge', { code });
  }

  twoFactorChallengeWithRecovery(recoveryCode: string): Observable<LoginResponse> {
    return this.http.post<LoginResponse>('auth/two-factor/challenge', { recoveryCode });
  }

  setupTwoFactor(): Observable<{ qrCodeDataUrl: string }> {
    return this.http.get<{ qrCodeDataUrl: string }>('auth/two-factor/setup');
  }

  confirmTwoFactorSetup(code: string): Observable<{ recoveryCodes: string[] }> {
    return this.http.post<{ recoveryCodes: string[] }>('auth/two-factor/confirm', { code });
  }

  disableTwoFactor(code: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>('auth/two-factor', { body: { code } });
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
    return this.http.get<{ authenticated: boolean; user: User | null }>('auth/status');
  }

  sendResetPasswordEmail(email: string): Observable<null> {
    const httpParams = createParams({ frontendUrl: window.location.origin });
    return this.http.get<null>(`auth/reset-password-email/${email}`, { params: httpParams });
  }

  resetPassword(token: string, password: string): Observable<null> {
    return this.http.patch<null>('auth/reset-password', { token, password });
  }

  validateResetToken(token: string): Observable<null> {
    const httpParams = createParams({ token });
    return this.http.get<null>('auth/validate-reset-token', { params: httpParams });
  }

  changePassword(dto: ChangePasswordRequest): Observable<void> {
    return this.http.patch<void>('change-password', dto);
  }

  sendVerification(frontendUrl: string): Observable<void> {
    return this.http.post<void>('auth/send-verification', { frontendUrl });
  }

  verifyEmail(token: string): Observable<{ message: string }> {
    return this.http.get<{ message: string }>('auth/verify-email', { params: { token } });
  }

  updateProfile(id: string, dto: UpdateCustomerRequest): Observable<User> {
    return this.http
      .patch<User | { data: User }>(`customers/${id}`, dto)
      .pipe(map(res => (res && 'data' in res ? res.data : res)));
  }

  getRedirectUrl(provider: string): Observable<string> {
    return this.http.get<string>(`${provider}/redirect`);
  }

  callback(provider: string): Observable<{ message: string; userSso: Sso }> {
    return this.http.get<{ message: string; userSso: Sso }>(`${provider}/callback`);
  }
}
