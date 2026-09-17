import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from '../services/auth-service';
import { PermissionAction } from '@pentacore/models';

export const permissionGuard: CanActivateFn = route => {
  const authService = inject(AuthService);
  const router = inject(Router);
  const requiredPermission = route.data['permission'] as PermissionAction | undefined;
  const warehouseParam = route.data['warehouseParam'] as string | undefined;
  const warehouseId = warehouseParam ? route.paramMap.get(warehouseParam) : null;

  if (!requiredPermission && !warehouseParam) {
    return true;
  }

  if (requiredPermission && warehouseParam) {
    if (authService.hasPermissionAndWarehouseScope(requiredPermission, warehouseId)) {
      return true;
    }
  } else if (requiredPermission) {
    if (authService.hasPermission(requiredPermission)) {
      return true;
    }
  } else if (authService.hasWarehouseScope(warehouseId)) {
    return true;
  }

  router.navigate(['/error/unauthorized']);
  return false;
};

