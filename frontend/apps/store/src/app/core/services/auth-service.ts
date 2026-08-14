import {
  ApplicationRef,
  computed,
  inject,
  Injectable,
  makeStateKey,
  PLATFORM_ID,
  signal,
  TransferState,
} from '@angular/core';
import { catchError, finalize, of, ReplaySubject, tap } from 'rxjs';
import { User, UserType } from '@pentacore/models';
import {
  ChangePasswordRequest,
  LoginRequest,
  RegisterRequest,
  UpdateCustomerRequest,
} from '@pentacore/validators';
import {
  AuthApiService,
  AuthLoginResponse,
  LoginResponse,
} from '../../features/auth/services/auth-api';
import { isPlatformBrowser, isPlatformServer } from '@angular/common';
import { environment } from '../../../environments/environment';

export enum AuthEventType {
  LOGIN = 'LOGIN',
  LOGOUT = 'LOGOUT',
  REGISTER = 'REGISTER',
  CHECK_AUTH = 'CHECK_AUTH',
  TWO_FACTOR_REQUIRED = 'TWO_FACTOR_REQUIRED',
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private platformId = inject(PLATFORM_ID);
  private appRef = inject(ApplicationRef);
  private transferState = inject(TransferState);
  private AUTH_USER_KEY = makeStateKey<User | null>('auth-user-key');

  private authApi = inject(AuthApiService);

  private authEvents$ = new ReplaySubject<{ type: AuthEventType; user: User | null }>(1);
  authEvents = this.authEvents$.asObservable();

  private _currentUser = signal<User | null>(null);
  private _initialAppLoaded = signal(false);

  currentUser = this._currentUser.asReadonly();
  initialAppLoaded = this._initialAppLoaded.asReadonly();
  isLoggedIn = computed(() => this._currentUser() !== null);
  isEmailVerified = computed(() => this._currentUser()?.isEmailVerified ?? false);
  userType = computed(() => this._currentUser()?.userType ?? null);
  hasShoppingAccess = computed(() => {
    const type = this.userType();
    return !type || type === UserType.CUSTOMER || type === UserType.GUEST_CUSTOMER;
  });
  fullName = computed(() => {
    const u = this._currentUser();
    return u ? `${u.firstName} ${u.lastName}` : null;
  });
  formattedName = computed(() => {
    const u = this._currentUser();
    return u ? `${u.lastName}, ${u.firstName}` : null;
  });

  initApp() {
    if (isPlatformBrowser(this.platformId)) {
      const cachedUser = this.transferState.get(this.AUTH_USER_KEY, null);
      if (cachedUser) {
        this.transferState.remove(this.AUTH_USER_KEY);
        this._currentUser.set(cachedUser);
        this._initialAppLoaded.set(true);
        this.authEvents$.next({
          type: AuthEventType.CHECK_AUTH,
          user: cachedUser,
        });
        setTimeout(() => this.appRef.tick(), 0);
        return of({ authenticated: true, user: cachedUser });
      }
    }

    if (!isPlatformBrowser(this.platformId)) {
      return of(null);
    }

    return this.checkAuth().pipe(
      catchError(() => {
        this._currentUser.set(null);
        this._initialAppLoaded.set(true);
        if (isPlatformBrowser(this.platformId)) {
          setTimeout(() => this.appRef.tick(), 0);
        }
        return of({ authenticated: false, user: null });
      })
    );
  }

  checkAuth() {
    return this.authApi.status().pipe(
      tap(({ authenticated, user }) => {
        const currentUser = authenticated ? user : null;
        this._currentUser.set(currentUser);
        this._initialAppLoaded.set(true);

        if (isPlatformServer(this.platformId) && currentUser) {
          this.transferState.set(this.AUTH_USER_KEY, currentUser);
        }

        this.authEvents$.next({
          type: AuthEventType.CHECK_AUTH,
          user: currentUser,
        });

        if (isPlatformBrowser(this.platformId)) {
          setTimeout(() => this.appRef.tick(), 0);
        }
      }),
      catchError(() => {
        this._currentUser.set(null);
        this._initialAppLoaded.set(true);
        this.authEvents$.next({ type: AuthEventType.CHECK_AUTH, user: null });
        if (isPlatformBrowser(this.platformId)) {
          setTimeout(() => this.appRef.tick(), 0);
        }
        return of({ authenticated: false, user: null });
      })
    );
  }

  login(dto: LoginRequest) {
    return this.authApi.login(dto).pipe(
      tap((res: AuthLoginResponse) => {
        if (res.requiresTwoFactor) {
          this.authEvents$.next({ type: AuthEventType.TWO_FACTOR_REQUIRED, user: null });
        } else if (res.user) {
          this._currentUser.set(res.user);
          this.authEvents$.next({ type: AuthEventType.LOGIN, user: res.user });
        }
      })
    );
  }

  twoFactorChallenge(code: string) {
    return this.authApi.twoFactorChallenge(code).pipe(
      tap((res: LoginResponse) => {
        this._currentUser.set(res.user);
        this.authEvents$.next({ type: AuthEventType.LOGIN, user: res.user });
      })
    );
  }

  twoFactorChallengeWithRecovery(recoveryCode: string) {
    return this.authApi.twoFactorChallengeWithRecovery(recoveryCode).pipe(
      tap((res: LoginResponse) => {
        this._currentUser.set(res.user);
        this.authEvents$.next({ type: AuthEventType.LOGIN, user: res.user });
      })
    );
  }

  setupTwoFactor() {
    return this.authApi.setupTwoFactor();
  }

  confirmTwoFactorSetup(code: string) {
    return this.authApi.confirmTwoFactorSetup(code);
  }

  disableTwoFactor(code: string) {
    return this.authApi.disableTwoFactor(code);
  }

  register(dto: RegisterRequest) {
    return this.authApi.register(dto).pipe(
      tap(({ user }: { user: User }) => {
        this._currentUser.set(user);
        this.authEvents$.next({ type: AuthEventType.REGISTER, user });
      })
    );
  }

  checkEmail(email: string) {
    return this.authApi.checkEmail(email);
  }

  loginWithProvider(provider: 'google' | 'facebook') {
    window.location.href = `${environment.apiUrl}/${provider}/redirect`;
  }

  logout() {
    return this.authApi.logout().pipe(
      finalize(() => {
        this._currentUser.set(null);
        this.authEvents$.next({ type: AuthEventType.LOGOUT, user: null });
      })
    );
  }

  changePassword(dto: ChangePasswordRequest) {
    return this.authApi.changePassword(dto);
  }

  updateProfile(id: string, dto: UpdateCustomerRequest) {
    return this.authApi.updateProfile(id, dto).pipe(
      tap(user => {
        this._currentUser.set(user);
      })
    );
  }

  hasRole(...roles: string[]) {
    return computed(() => {
      const type = this._currentUser()?.userType;
      return type ? roles.includes(type) : false;
    });
  }
}
