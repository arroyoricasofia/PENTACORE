import {computed, inject, Injectable, PLATFORM_ID, signal} from '@angular/core'
import {catchError, finalize, of, ReplaySubject, switchMap, tap} from 'rxjs'
import { User } from '@pentacore/models'
import { ChangePasswordRequest, LoginRequest, RegisterRequest, UpdateCustomerRequest } from '@pentacore/validators'
import {AuthApiService} from '../../features/auth/services/auth-api';
import {isPlatformBrowser} from '@angular/common';
import {environment} from '../../../environments/environment';

export enum AuthEventType {
  LOGIN = 'LOGIN',
  LOGOUT = 'LOGOUT',
  REGISTER = 'REGISTER',
  CHECK_AUTH = 'CHECK_AUTH',
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private platformId = inject(PLATFORM_ID)

  private authApi = inject(AuthApiService)

  private authEvents$ = new ReplaySubject<{ type: AuthEventType; user: User | null }>(1)
  authEvents = this.authEvents$.asObservable()

  private _currentUser = signal<User | null>(null)
  private _initialAppLoaded = signal(false);

  currentUser = this._currentUser.asReadonly()
  initialAppLoaded = this._initialAppLoaded.asReadonly();
  isLoggedIn = computed(() => this._currentUser() !== null)
  isEmailVerified = computed(() => this._currentUser()?.isEmailVerified ?? false)
  userType = computed(() => this._currentUser()?.userType ?? null)
  fullName = computed(() => {
    const u = this._currentUser()
    return u ? `${u.firstName} ${u.lastName}` : null
  })
  formattedName = computed(() => {
    const u = this._currentUser()
    return u ? `${u.lastName}, ${u.firstName}` : null
  })

  initApp() {
    if (!isPlatformBrowser(this.platformId)) return of(null)
    return this.authApi.getCsrfToken().pipe(
      switchMap(() => this.checkAuth())
    )
  }

  checkAuth() {
    return this.authApi.status().pipe(
      tap(({ authenticated, user }) => {
        this._currentUser.set(authenticated ? user : null);
        this._initialAppLoaded.set(true);
        this.authEvents$.next({ type: AuthEventType.CHECK_AUTH, user: authenticated ? user : null });
      }),
      // Handle the case where the server returns 401 (Unauthorized) for the status check
      // This is common when the user is not logged in, and we should treat it as 'authenticated: false'
      catchError(() => {
        this._currentUser.set(null);
        this._initialAppLoaded.set(true);
        this.authEvents$.next({ type: AuthEventType.CHECK_AUTH, user: null });
        return of({ authenticated: false, user: null });
      })
    )
  }

  login(dto: LoginRequest) {
    return this.authApi.login(dto).pipe(
      tap(({ user }: { user: User }) => {
          this._currentUser.set(user);
          this.authEvents$.next({ type: AuthEventType.LOGIN, user });
      })
    )
  }

  register(dto: RegisterRequest) {
    return this.authApi.register(dto).pipe(
      tap(({ user }: { user: User }) => {
          this._currentUser.set(user);
          this.authEvents$.next({ type: AuthEventType.REGISTER, user });
      })
    )
  }

  loginWithProvider(provider: 'google' | 'facebook') {
    window.location.href = `${environment.apiUrl}/${provider}/redirect`
  }

  logout() {
    return this.authApi.logout().pipe(
      finalize(() => {
          this._currentUser.set(null);
          this.authEvents$.next({ type: AuthEventType.LOGOUT, user: null });
      })
    )
  }

  changePassword(dto: ChangePasswordRequest) {
    return this.authApi.changePassword(dto)
  }

  updateProfile(id: string, dto: UpdateCustomerRequest) {
    return this.authApi.updateProfile(id, dto).pipe(
      tap((user) => {
        this._currentUser.set(user);
      })
    );
  }

  hasRole(...roles: string[]) {
    return computed(() => {
      const type = this._currentUser()?.userType
      return type ? roles.includes(type) : false
    })
  }
}
