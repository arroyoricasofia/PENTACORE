import { inject } from '@angular/core'
import { CanActivateFn, Router } from '@angular/router'
import { AuthService } from '../services/auth-service'
import { PermissionAction } from '@pentacore/models'

export const permissionGuard: CanActivateFn = (route) => {
  const authService = inject(AuthService)
  const router = inject(Router)
  const requiredPermission = route.data['permission'] as PermissionAction

  if (!requiredPermission || authService.hasPermission(requiredPermission)) {
    return true
  }

  router.navigate(['/error/unauthorized'])
  return false
}
