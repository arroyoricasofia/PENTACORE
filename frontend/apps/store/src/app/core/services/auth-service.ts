import {computed, inject, Injectable, PLATFORM_ID, signal} from '@angular/core'
import {finalize, of, switchMap, tap} from 'rxjs'
import { User } from '@pentacore/models'
import { ChangePasswordRequest, LoginRequest, RegisterRequest, UpdateCustomerRequest } from '@pentacore/validators'
import {AuthApiService} from '../../features/auth/services/auth-api';
import {isPlatformBrowser} from '@angular/common';
import {environment} from '../../../environments/environment';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private platformId = inject(PLATFORM_ID)

  private authApi = inject(AuthApiService)

  private _currentUser = signal<User | null>(null)

  currentUser = this._currentUser.asReadonly()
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
        this._currentUser.set(authenticated ? user : null)
      })
    )
  }

  login(dto: LoginRequest) {
    return this.authApi.login(dto).pipe(
      tap(({ user }) => this._currentUser.set(user))
    )
  }

  register(dto: RegisterRequest) {
    return this.authApi.register(dto).pipe(
      tap(({ user }) => this._currentUser.set(user))
    )
  }

  loginWithProvider(provider: 'google' | 'facebook') {
    window.location.href = `${environment.apiUrl}/${provider}/redirect`
  }

  logout() {
    return this.authApi.logout().pipe(
      finalize(() => this._currentUser.set(null))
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
