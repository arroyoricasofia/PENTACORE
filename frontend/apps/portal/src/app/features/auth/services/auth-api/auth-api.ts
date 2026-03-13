import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginUser {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  normalizedUsername: string;
  userType: string;
  lastLoginAt: string;
}

export interface LoginResponse {
  message: string;
  user: LoginUser;
}

export interface LogoutResponse {
  message: string;
}


@Injectable({
  providedIn: 'root',
})
export class AuthApi {
  private http = inject(HttpClient);

  login(dto: LoginRequest): Observable<LoginResponse> {
    return this.http.post<LoginResponse>('login', dto);
  }

  logout(): Observable<LogoutResponse> {
    return this.http.post<LogoutResponse>('logout', {});
  }
}
