import { computed, inject, Injectable, signal } from '@angular/core'
import { switchMap, tap } from 'rxjs'
import { User } from '@pentacore/models'
import { ChangePasswordRequest, LoginRequest } from '@pentacore/validators'
import { AuthApiService } from '../../features/auth/services/auth-api'

@Injectable({ providedIn: 'root' })
export class AuthService {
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

  initApp() {
    return this.authApi.getCsrfToken().pipe(switchMap(() => this.checkAuth()))
  }

  checkAuth() {
    return this.authApi.status().pipe(
      tap(({ authenticated, user }) => {
        this._currentUser.set(authenticated ? user : null)
      })
    )
  }

  login(dto: LoginRequest) {
    return this.authApi.login(dto).pipe(tap(({ user }) => this._currentUser.set(user)))
  }

  logout() {
    return this.authApi.logout().pipe(tap(() => this._currentUser.set(null)))
  }

  changePassword(dto: ChangePasswordRequest) {
    return this.authApi.changePassword(dto)
  }

  hasRole(...roles: string[]) {
    return computed(() => {
      const type = this._currentUser()?.userType
      return type ? roles.includes(type) : false
    })
  }
}
