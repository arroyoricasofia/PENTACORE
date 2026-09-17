import { computed, inject, Injectable, signal } from '@angular/core';
import { catchError, of, switchMap, tap } from 'rxjs';
import {
  type AccessContext,
  PermissionAction,
  User,
  UserType,
  WarehouseScope,
} from '@pentacore/models';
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
  private accessRefreshTimer: ReturnType<typeof setTimeout> | null = null;

  currentUser = this._currentUser.asReadonly();
  isLoggedIn = computed(() => this._currentUser() !== null);
  isEmailVerified = computed(() => this._currentUser()?.isEmailVerified ?? false);
  userType = computed(() => this._currentUser()?.userType ?? null);
  fullName = computed(() => {
    const u = this._currentUser();
    return u ? `${u.firstName} ${u.lastName}` : null;
  });
  warehouseScope = computed(() => {
    const u = this._currentUser();
    return (
      u?.warehouseScope ??
      (u as { warehouse_scope?: WarehouseScope } | null)?.warehouse_scope ??
      WarehouseScope.ALL
    );
  });
  warehouseAccess = computed(() => {
    const user = this._currentUser();
    if (!user) return [];
    return user.accessContext?.warehouseIds ?? user.warehouseAccess ?? [];
  });
  isWarehouseRestricted = computed(() => this.warehouseScope() === WarehouseScope.SPECIFIC);
  allowedWarehouseIds = computed(() =>
    this.isWarehouseRestricted() ? this.warehouseAccess() : null
  );

  initApp() {
    return this.authApi.getCsrfToken().pipe(
      switchMap(() => this.checkAuth()),
      catchError(() => {
        this.clearSession();
        return of(null);
      })
    );
  }

  clearSession() {
    this.clearAccessRefreshTimer();
    this._currentUser.set(null);
  }

  checkAuth() {
    return this.authApi.status().pipe(
      tap(({ authenticated, user, accessContext }) => {
        if (authenticated && user) {
          this.applyAuthenticatedUser(user, accessContext);
        } else {
          this.clearSession();
        }
      })
    );
  }

  login(dto: LoginRequest) {
    return this.authApi.login(dto).pipe(
      tap((res: AuthLoginResponse) => {
        if ('user' in res && res.user) {
          this.applyAuthenticatedUser(res.user, res.accessContext);
        }
      })
    );
  }

  twoFactorChallenge(code: string) {
    return this.authApi
      .twoFactorChallenge(code)
      .pipe(
        tap((res: LoginResponse) => this.applyAuthenticatedUser(res.user, res.accessContext))
      );
  }

  twoFactorChallengeWithRecovery(recoveryCode: string) {
    return this.authApi
      .twoFactorChallengeWithRecovery(recoveryCode)
      .pipe(
        tap((res: LoginResponse) => this.applyAuthenticatedUser(res.user, res.accessContext))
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

  logout() {
    return this.authApi.logout().pipe(
      tap(() => {
        this.clearAccessRefreshTimer();
        this._currentUser.set(null);
      })
    );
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
    if (!user) return false;

    // Root, System Admin, Administrator, Owner, or rank >= 90 bypass all permission checks
    const isRootOrAdmin =
      user.userType === UserType.ROOT ||
      user.userType === UserType.SYSTEM_ADMIN ||
      (user.accessContext?.highestRank ?? 0) >= 90 ||
      (user.accessContext?.roles ?? []).some(
        r => r.toLowerCase() === 'administrator' || r.toLowerCase() === 'owner'
      );
    if (isRootOrAdmin) return true;

    const permissions = user.accessContext?.permissions || [];

    // Check accessContext first (flattened permissions from backend)
    if (permissions.length > 0) {
      return permissions.some(p => {
        if (p === '*') return true;
        if (p === action) return true;

        if (p.endsWith(':*')) {
          const prefix = p.split(':')[0];
          return action.startsWith(prefix + ':');
        }

        return false;
      });
    }

    // Fallback to roles if accessContext is missing
    if (!user.roles) return false;

    return user.roles.some(role =>
      role.permissions?.some(permission => {
        const name = permission.name;
        if (name === '*') return true;
        if (name === action) return true;

        if (name.endsWith(':*')) {
          const prefix = name.split(':')[0];
          return action.startsWith(prefix + ':');
        }

        return false;
      })
    );
  }

  hasWarehouseScope(warehouseId?: string | null): boolean {
    const user = this._currentUser();
    if (!user) {
      return false;
    }

    if (
      user.userType === UserType.ROOT ||
      user.userType === UserType.SYSTEM_ADMIN ||
      (user.accessContext?.highestRank ?? 0) >= 90 ||
      (user.accessContext?.roles ?? []).some(
        r => r.toLowerCase() === 'administrator' || r.toLowerCase() === 'owner'
      )
    ) {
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

  canRemoveCustomerTwoFactor(): boolean {
    const user = this._currentUser();
    if (!user) return false;
    if (user.userType === UserType.ROOT || user.userType === UserType.SYSTEM_ADMIN) return true;
    return this.hasPermission(PermissionAction.CUSTOMER_MANAGE);
  }

  canRemoveEmployeeTwoFactor(target: User | null): boolean {
    const user = this._currentUser();
    if (!user || !target) return false;

    // Self-removal is blocked via admin flow
    if (user.id === target.id) return false;

    // Root 2FA cannot be removed by any admin action
    if (target.userType === UserType.ROOT) return false;

    // Only Root can remove 2FA for a System Administrator
    if (target.userType === UserType.SYSTEM_ADMIN) {
      return user.userType === UserType.ROOT;
    }

    if (target.userType === UserType.EMPLOYEE) {
      if (user.userType === UserType.ROOT || user.userType === UserType.SYSTEM_ADMIN) {
        return true;
      }

      if (!this.hasPermission(PermissionAction.EMPLOYEE_MANAGE)) {
        return false;
      }

      const actorRank = user.accessContext?.highestRank ?? user.roles?.[0]?.rank ?? 0;
      const targetRank = target.accessContext?.highestRank ?? target.roles?.[0]?.rank ?? 0;
      return actorRank > targetRank;
    }

    return false;
  }

  private getAllowedWarehouseIds(user: User): readonly string[] {
    return user.accessContext?.warehouseIds ?? user.warehouseAccess ?? [];
  }

  private applyAuthenticatedUser(user: User, accessContext: AccessContext | null): void {
    this._currentUser.set({ ...user, accessContext });
    this.scheduleAccessRefresh(accessContext?.nextAccessChangeAt);
  }

  private scheduleAccessRefresh(nextAccessChangeAt?: string | null): void {
    this.clearAccessRefreshTimer();
    if (!nextAccessChangeAt) return;

    const delay = new Date(nextAccessChangeAt).getTime() - Date.now() + 500;
    if (!Number.isFinite(delay)) return;

    this.accessRefreshTimer = setTimeout(
      () => this.checkAuth().subscribe({ error: () => this.clearAccessRefreshTimer() }),
      Math.min(Math.max(delay, 0), 2_147_000_000)
    );
  }

  private clearAccessRefreshTimer(): void {
    if (this.accessRefreshTimer) clearTimeout(this.accessRefreshTimer);
    this.accessRefreshTimer = null;
  }
}
