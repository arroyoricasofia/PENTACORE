import { computed, inject, Injectable, signal } from '@angular/core';
import { switchMap, tap } from 'rxjs';
import { PermissionAction, User, UserType, WarehouseScope } from '@pentacore/models';
import { ChangePasswordRequest, LoginRequest } from '@pentacore/validators';
import {
  AuthApiService,
  AuthLoginResponse,
  LoginResponse,
} from '../../features/auth/services/auth-api';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private authApi = inject(AuthApiService);

  private _currentUser = signal<User | null>(null);

  currentUser = this._currentUser.asReadonly();
  isLoggedIn = computed(() => this._currentUser() !== null);
  isEmailVerified = computed(() => this._currentUser()?.isEmailVerified ?? false);
  userType = computed(() => this._currentUser()?.userType ?? null);
  fullName = computed(() => {
    const u = this._currentUser();
    return u ? `${u.firstName} ${u.lastName}` : null;
  });
  warehouseScope = computed(() => this._currentUser()?.warehouseScope ?? WarehouseScope.ALL);
  warehouseAccess = computed(() => this._currentUser()?.warehouseAccess ?? []);
  isWarehouseRestricted = computed(() => this.warehouseScope() === WarehouseScope.SPECIFIC);
  allowedWarehouseIds = computed(() =>
    this.isWarehouseRestricted() ? this.warehouseAccess() : null
  );

  initApp() {
    return this.authApi.getCsrfToken().pipe(switchMap(() => this.checkAuth()));
  }

  checkAuth() {
    return this.authApi.status().pipe(
      tap(({ authenticated, user }) => {
        this._currentUser.set(authenticated ? user : null);
      })
    );
  }

  login(dto: LoginRequest) {
    return this.authApi.login(dto).pipe(
      tap((res: AuthLoginResponse) => {
        if (!res.requiresTwoFactor && res.user) {
          this._currentUser.set(res.user);
        }
      })
    );
  }

  twoFactorChallenge(code: string) {
    return this.authApi
      .twoFactorChallenge(code)
      .pipe(tap((res: LoginResponse) => this._currentUser.set(res.user)));
  }

  twoFactorChallengeWithRecovery(recoveryCode: string) {
    return this.authApi
      .twoFactorChallengeWithRecovery(recoveryCode)
      .pipe(tap((res: LoginResponse) => this._currentUser.set(res.user)));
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

  logout() {
    return this.authApi.logout().pipe(tap(() => this._currentUser.set(null)));
  }

  changePassword(dto: ChangePasswordRequest) {
    return this.authApi.changePassword(dto);
  }

  hasRole(...roles: string[]) {
    return computed(() => {
      const type = this._currentUser()?.userType;
      return type ? roles.includes(type) : false;
    });
  }

  hasPermission(action: PermissionAction): boolean {
    const user = this._currentUser();
    if (!user) {
      return false;
    }

    if (user.userType === UserType.ROOT || user.userType === UserType.SYSTEM_ADMIN) {
      return true;
    }

    if (user.accessContext?.permissions?.includes(action)) {
      return true;
    }

    if (!user.roles) {
      return false;
    }

    return user.roles.some(role =>
      role.permissions?.some(permission => permission.name === action)
    );
  }

  hasWarehouseScope(warehouseId?: string | null): boolean {
    const user = this._currentUser();
    if (!user) {
      return false;
    }

    if (user.userType === UserType.ROOT || user.userType === UserType.SYSTEM_ADMIN) {
      return true;
    }

    if (user.warehouseScope !== WarehouseScope.SPECIFIC) {
      return true;
    }

    const allowedWarehouseIds = this.getAllowedWarehouseIds(user);
    if (!warehouseId) {
      return allowedWarehouseIds.length > 0;
    }

    return allowedWarehouseIds.includes(warehouseId);
  }

  hasPermissionAndWarehouseScope(action: PermissionAction, warehouseId?: string | null): boolean {
    return this.hasPermission(action) && this.hasWarehouseScope(warehouseId);
  }

  private getAllowedWarehouseIds(user: User): readonly string[] {
    return user.accessContext?.warehouseIds ?? user.warehouseAccess ?? [];
  }
}
