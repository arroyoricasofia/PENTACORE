import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { AccessContext, Sso, User } from '@pentacore/models';
import { ChangePasswordRequest, LoginRequest } from '@pentacore/validators';
import { Observable } from 'rxjs';

export interface LoginResponse {
  message: string;
  user: User;
  accessContext: AccessContext;
  requiresTwoFactor?: never;
}

export interface TwoFactorRequiredResponse {
  requiresTwoFactor: true;
  user?: never;
  requiresEmailVerification?: never;
}

export interface EmailVerificationRequiredResponse {
  requiresEmailVerification: true;
  requiresTwoFactor?: never;
  user?: never;
}

export type AuthLoginResponse =
  | LoginResponse
  | TwoFactorRequiredResponse
  | EmailVerificationRequiredResponse;

@Injectable({
  providedIn: 'root',
})
export class AuthApiService {
  private http = inject(HttpClient);

  login(dto: LoginRequest): Observable<AuthLoginResponse> {
    return this.http.post<AuthLoginResponse>('employee/login', {
      ...dto,
      frontendUrl: window.location.origin,
    });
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

  adminRemoveTwoFactor(userId: string, reason?: string): Observable<{ message: string }> {
    return this.http.delete<{ message: string }>(`auth/users/${userId}/two-factor`, {
      body: reason ? { reason } : {},
    });
  }

  logout(): Observable<{ message: string }> {
    return this.http.post<{ message: string }>('logout', {});
  }

  me(): Observable<User & { accessContext: AccessContext }> {
    return this.http.get<User & { accessContext: AccessContext }>('me');
  }

  status(): Observable<{
    authenticated: boolean;
    user: User | null;
    accessContext: AccessContext | null;
  }> {
    return this.http.get<{
      authenticated: boolean;
      user: User | null;
      accessContext: AccessContext | null;
    }>('auth/status');
  }

  getCsrfToken() {
    return this.http.get('csrf-token');
  }

  changePassword(dto: ChangePasswordRequest): Observable<void> {
    return this.http.patch<void>('change-password', dto);
  }

  verifyEmail(token: string): Observable<{ message: string }> {
    return this.http.get<{ message: string }>('auth/verify-email', { params: { token } });
  }

  resendVerification(email: string): Observable<void> {
    return this.http.post<void>('auth/resend-verification', {
      email,
      frontendUrl: window.location.origin,
    });
  }

  getRedirectUrl(provider: string): Observable<string> {
    return this.http.get<string>(`${provider}/redirect`);
  }

  callback(provider: string): Observable<{ message: string; userSso: Sso }> {
    return this.http.get<{ message: string; userSso: Sso }>(`${provider}/callback`);
  }
}
