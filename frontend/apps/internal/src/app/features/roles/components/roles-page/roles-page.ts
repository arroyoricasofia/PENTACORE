import { Component, effect, inject, OnInit, OnDestroy, ViewChild } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, Subscription } from 'rxjs';
import { debounceTime, distinctUntilChanged } from 'rxjs/operators';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { Role, Permission, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import { RolesApiService } from '../../services/roles-api';
import { CreateRoles } from '../create-roles/create-roles';
import { ButtonModule } from 'primeng/button';
import { SkeletonModule } from 'primeng/skeleton';
import { MessageModule } from 'primeng/message';
import { PaginatorModule } from 'primeng/paginator';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { InputTextModule } from 'primeng/inputtext';
import { RolesStore, PermissionGroup } from '../../store/roles.store';

@Component({
  selector: 'app-roles-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ConfirmDialogModule,
    ToastModule,
    ButtonModule,
    CreateRoles,
    SkeletonModule,
    PaginatorModule,
    InputGroupModule,
    InputGroupAddonModule,
    InputTextModule,
    MessageModule,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './roles-page.html',
  styleUrl: './roles-page.scss',
})
export class RolesPage implements OnInit, OnDestroy {
  protected readonly store = inject(RolesStore);
  private readonly rolesApi = inject(RolesApiService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly messageService = inject(MessageService);
  private readonly title = inject(Title);
  protected readonly authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  @ViewChild(CreateRoles) createRolesDialog!: CreateRoles;

  searchQuery = '';
  enabledPermissionIds = new Set<number>();
  
  warehouseAccess: 'all' | 'specific' = 'all';
  warehouses: Record<string, boolean> = { A: true, B: false, C: false };

  constructor() {
    effect(() => {
      const role = this.store.selectedRole();
      if (role) {
        this.syncPermissionState();
      }
    });
  }

  private readonly searchSubject = new Subject<string>();
  private searchSub?: Subscription;

  ngOnInit(): void {
    this.title.setTitle('Roles │ Pentacore');
    this.store.loadRoles();
    this.store.loadPermissions();

    this.searchSub = this.searchSubject
      .pipe(debounceTime(300), distinctUntilChanged())
      .subscribe((query) => {
        this.store.setSearch(query);
      });
  }

  ngOnDestroy(): void {
    this.searchSub?.unsubscribe();
  }

  onSearchInput(value: string): void {
    this.searchSubject.next(value);
  }

  selectRole(role: Role): void {
    this.store.selectRole(role.id);
    this.enabledPermissionIds.clear(); // Will be synced when role is loaded
    // Need a way to sync when store.selectedRole() changes. 
    // We can use an effect or just sync manually after load if we had a callback.
    // Let's use an effect in a moment or a simple interval check? 
    // Actually, we can just sync in the template or when roles load.
    // For now, let's add a manual sync in an effect.
  }

  deleteRole(): void {
    const selectedRole = this.store.selectedRole();
    if (!selectedRole) return;

    const roleName = selectedRole.roleName;
    const roleId = selectedRole.id;

    this.confirmationService.confirm({
      message: `Are you sure you want to delete the role "${roleName}"? This action cannot be undone.`,
      header: 'Delete Role',
      icon: 'pi pi-trash',
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        this.rolesApi.delete(roleId).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Role Deleted',
              detail: `"${roleName}" has been deleted.`,
              life: 4000,
            });
            this.store.removeRoleLocally(roleId);
          },
          error: () => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to delete role.',
              life: 4000,
            });
          },
        });
      },
    });
  }

  onRoleCreated(data: { roleName: string; briefDescription: string }) {
    this.store.loadRoles();
    this.messageService.add({
      severity: 'success',
      summary: 'Role Created',
      detail: `Role "${data.roleName}" has been created.`,
      life: 4000,
    });
  }


  onPageChange(event: { page?: number; rows?: number }): void {
    if (event.page !== undefined) {
      this.store.setPage(event.page + 1);
    }
    if (event.rows !== undefined) {
      this.store.setPageSize(event.rows);
    }
  }

  toggleGroup(group: PermissionGroup): void {
    group.expanded = !group.expanded;
  }

  isPermissionEnabled(permission: Permission): boolean {
    return this.enabledPermissionIds.has(permission.id);
  }

  togglePermission(permission: Permission): void {
    if (this.enabledPermissionIds.has(permission.id)) {
      this.enabledPermissionIds.delete(permission.id);
    } else {
      this.enabledPermissionIds.add(permission.id);
    }
    this.updateRolePermissions();
  }

  selectAllPermissions(): void {
    for (const p of this.store.permissions()) {
      this.enabledPermissionIds.add(p.id);
    }
    this.updateRolePermissions();
  }

  deselectAllPermissions(): void {
    this.enabledPermissionIds.clear();
    this.updateRolePermissions();
  }

  getEnabledCount(group: PermissionGroup): number {
    return group.permissions.filter((p) => this.enabledPermissionIds.has(p.id)).length;
  }





  formatPermissionAction(permission: Permission): string {
    const colonIndex = permission.name.indexOf(':');
    if (colonIndex === -1) return permission.name;
    const action = permission.name.substring(colonIndex + 1);
    return action.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  }

  private syncPermissionState(): void {
    this.enabledPermissionIds.clear();
    const role = this.store.selectedRole();
    if (role?.permissions) {
      for (const perm of role.permissions) {
        this.enabledPermissionIds.add(perm.id);
      }
    }
  }

  private updateRolePermissions(): void {
    const selectedRole = this.store.selectedRole();
    if (!selectedRole) return;

    const permissionIds = Array.from(this.enabledPermissionIds);
    this.rolesApi.update(selectedRole.id, { permissions: permissionIds }).subscribe({
      next: (updatedRole) => {
        this.store.updateRoleLocally(updatedRole);
        this.messageService.add({
          severity: 'success',
          summary: 'Permissions Updated',
          detail: `Permissions for "${updatedRole.roleName}" have been saved.`,
          life: 3000,
        });
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to update permissions.',
          life: 4000,
        });
        // Re-sync to revert UI state
        this.syncPermissionState();
      },
    });
  }


}
