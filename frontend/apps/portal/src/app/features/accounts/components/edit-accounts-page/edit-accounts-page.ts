import { CommonModule } from '@angular/common';
import { Component, computed, inject, OnInit, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { Title } from '@angular/platform-browser';
import { forkJoin, of } from 'rxjs';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { InputTextModule } from 'primeng/inputtext';
import { MessageModule } from 'primeng/message';
import { SelectModule } from 'primeng/select';
import { TagModule } from 'primeng/tag';
import { ConfirmationService } from 'primeng/api';
import { PaginatorModule } from 'primeng/paginator';
import { PermissionAction, Role, TemporaryRoleAssignment, User, UserType, WarehouseScope } from '@pentacore/models';
import { AccountsApiService } from '../../services/accounts-api';
import { RolesApiService } from '../../../roles/services/roles-api';
import { AuthService } from '../../../../core/services/auth-service';
import { AuthApiService } from '../../../auth/services/auth-api';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-edit-accounts-page',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    ButtonModule,
    CheckboxModule,
    InputTextModule,
    MessageModule,
    SelectModule,
    TagModule,
    ConfirmDialogModule,
    PaginatorModule,
  ],
  templateUrl: './edit-accounts-page.html',
  styleUrl: './edit-accounts-page.scss',
})
export class EditAccountsPage implements OnInit {
  private readonly titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly fb = inject(FormBuilder);
  private readonly accountsApi = inject(AccountsApiService);
  private readonly rolesApi = inject(RolesApiService);
  private readonly authService = inject(AuthService);
  private readonly authApi = inject(AuthApiService);
  private readonly confirmationService = inject(ConfirmationService);

  canManageTemporaryRoles(): boolean {
    return this.authService.hasPermission(PermissionAction.EMPLOYEE_MANAGE);
  }

  canRemoveTwoFactor(account: User | null): boolean {
    return this.authService.canRemoveEmployeeTwoFactor(account);
  }

  readonly localTimeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  employeeId = '';
  employee = signal<User | null>(null);
  assignments = signal<TemporaryRoleAssignment[]>([]);
  roles = signal<Role[]>([]);
  loading = signal(true);
  saving = signal(false);
  removingTwoFactor = signal(false);
  error = signal<string | null>(null);
  success = signal<string | null>(null);
  generatedPassword = signal<string | null>(null);

  pastRoles = signal<TemporaryRoleAssignment[]>([]);
  pastRolesPage = signal(1);
  pastRolesPerPage = signal(5);
  pastRolesTotal = signal(0);

  employeeDetailsForm = this.fb.nonNullable.group({
    firstName: ['', [Validators.required, Validators.minLength(2)]],
    lastName: ['', [Validators.required, Validators.minLength(1)]],
    email: ['', [Validators.required, Validators.email]],
    warehouseScope: [WarehouseScope.ALL as WarehouseScope, [Validators.required]],
  });

  readonly warehouseScopeOptions = [
    { label: 'All Warehouses (Access Everywhere)', value: WarehouseScope.ALL },
    { label: 'Specific Warehouses Only (Restricted)', value: WarehouseScope.SPECIFIC },
  ];

  permanentRoleForm = this.fb.group({
    roleId: [null as number | null, Validators.required],
  });

  temporaryRoleForm = this.fb.group({
    roleId: [null as number | null, Validators.required],
    durationMinutes: [480, Validators.required],
    expiresAtLocal: [''],
    reason: [''],
  });

  durationOptions = [
    { label: '8 hours', value: 480 },
    { label: '1 day', value: 1440 },
    { label: '1 week', value: 10080 },
    { label: 'Custom date & time', value: 0 },
  ];

  activeTemporaryRoles = computed(() =>
    this.assignments().filter(assignment => assignment.status === 'active')
  );

  inactiveTemporaryRoles = computed(() => this.pastRoles());

  temporaryRoleOptions = computed(() => {
    const rawPermanentId = this.employee()?.roles?.[0]?.id;
    const permanentRoleId =
      rawPermanentId !== undefined && rawPermanentId !== null ? Number(rawPermanentId) : null;
    const activeRoleIds = new Set(
      this.activeTemporaryRoles().map(assignment => Number(assignment.roleId))
    );
    const currentUser = this.authService.currentUser();
    const rolesList = this.roles();

    let currentUserRank = 0;
    if (currentUser?.userType === UserType.ROOT) {
      currentUserRank = 999999;
    } else {
      const userRoleNames = new Set(currentUser?.roles?.map(r => r.roleName?.toLowerCase()) ?? []);
      const matchedRanks = rolesList
        .filter(r => userRoleNames.has(r.roleName?.toLowerCase()))
        .map(r => r.rank ?? 0);
      currentUserRank = matchedRanks.length > 0 ? Math.max(...matchedRanks) : 0;
    }

    return rolesList
      .filter(
        role =>
          Number(role.id) !== permanentRoleId &&
          !activeRoleIds.has(Number(role.id)) &&
          role.roleName?.toLowerCase() !== 'owner' &&
          (role.rank === undefined || role.rank < currentUserRank)
      )
      .map(role => ({ label: role.roleName, value: Number(role.id) }));
  });

  permanentRoleOptions = computed(() =>
    this.roles()
      .filter(role => role.roleName?.toLowerCase() !== 'owner')
      .map(role => ({ label: role.roleName, value: Number(role.id) }))
  );

  ngOnInit(): void {
    this.titleService.setTitle(`Edit Employee | ${this.brandThemeService.companyName()}`);
    this.employeeId = this.route.snapshot.paramMap.get('account_id') ?? '';
    if (!this.employeeId) {
      this.error.set('Employee account was not found.');
      this.loading.set(false);
      return;
    }
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.generatedPassword.set(null);
    forkJoin({
      employee: this.accountsApi.get(this.employeeId),
      assignments: this.canManageTemporaryRoles()
        ? this.accountsApi.getTemporaryRoles(this.employeeId, { status: 'active' })
        : of({ data: [] as TemporaryRoleAssignment[] }),
      roles: this.rolesApi.getAll(),
    }).subscribe({
      next: ({ employee, assignments, roles }) => {
        this.employee.set(employee);
        this.assignments.set(assignments.data);
        this.roles.set(roles);
        this.employeeDetailsForm.patchValue({
          firstName: employee.firstName ?? '',
          lastName: employee.lastName ?? '',
          email: employee.email,
          warehouseScope: employee.warehouseScope ?? WarehouseScope.ALL,
        });
        this.employeeDetailsForm.markAsPristine();
        const permanentRoleId = employee.roles?.[0]?.id ? Number(employee.roles[0].id) : null;
        this.permanentRoleForm.patchValue({ roleId: permanentRoleId });
        this.loading.set(false);
      },
      error: err => {
        this.error.set(err?.error?.message ?? 'Failed to load employee access.');
        this.loading.set(false);
      },
    });

    this.loadPastRoles();
  }

  loadPastRoles(): void {
    if (!this.canManageTemporaryRoles() || !this.employeeId) return;
    this.accountsApi
      .getTemporaryRoles(this.employeeId, {
        page: this.pastRolesPage(),
        perPage: this.pastRolesPerPage(),
        status: 'inactive',
      })
      .subscribe({
        next: res => {
          this.pastRoles.set(res.data);
          this.pastRolesTotal.set(res.meta?.total ?? res.data.length);
        },
      });
  }

  onPastRolesPageChange(event: { page?: number; first?: number; rows?: number }): void {
    const newPage = (event.page ?? 0) + 1;
    this.pastRolesPage.set(newPage);
    if (event.rows) this.pastRolesPerPage.set(event.rows);
    this.loadPastRoles();
  }

  updateEmployeeDetails(): void {
    this.employeeDetailsForm.markAllAsTouched();
    if (this.employeeDetailsForm.invalid || this.saving()) return;

    const details = this.employeeDetailsForm.getRawValue();
    this.beginSave();
    this.accountsApi
      .updateAccount(this.employeeId, {
        firstName: details.firstName.trim(),
        lastName: details.lastName.trim(),
        email: details.email.trim(),
        warehouseScope: details.warehouseScope,
      })
      .subscribe({
        next: updatedUser => {
          this.employee.set(updatedUser);
          this.employeeDetailsForm.patchValue({
            firstName: updatedUser.firstName ?? '',
            lastName: updatedUser.lastName ?? '',
            email: updatedUser.email,
            warehouseScope: updatedUser.warehouseScope ?? WarehouseScope.ALL,
          });
          this.employeeDetailsForm.markAsPristine();
          this.success.set('Employee details updated.');
          this.saving.set(false);
        },
        error: err => this.failSave(err, 'Failed to update employee details.'),
      });
  }

  toggleEmployeeStatus(): void {
    const account = this.employee();
    if (!account || this.saving()) return;

    const action = account.isActive ? 'deactivate' : 'activate';
    if (!confirm(`Are you sure you want to ${action} ${account.name || account.email}?`)) return;

    this.beginSave();
    const request$ = account.isActive
      ? this.accountsApi.setInactive(account.id)
      : this.accountsApi.setActive(account.id);

    request$.subscribe({
      next: () => {
        this.success.set(`Employee account ${account.isActive ? 'deactivated' : 'activated'}.`);
        this.saving.set(false);
        this.load();
      },
      error: err => this.failSave(err, `Failed to ${action} employee account.`),
    });
  }

  resetEmployeePassword(): void {
    const account = this.employee();
    if (!account || this.saving()) return;

    this.confirmationService.confirm({
      header: 'Reset Employee Password',
      message: `Generate a new password for ${account.name || account.email}? Their current password will stop working immediately.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Reset Password',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-warning',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        if (this.saving()) return;

        this.beginSave();
        this.accountsApi.resetPassword(account.id).subscribe({
          next: response => {
            this.generatedPassword.set(response.password);
            this.success.set('Employee password reset. Copy the generated password now.');
            this.saving.set(false);
          },
          error: err => this.failSave(err, 'Failed to reset employee password.'),
        });
      },
    });
  }

  confirmRemoveTwoFactor(): void {
    const account = this.employee();
    if (!account || this.removingTwoFactor()) return;

    this.confirmationService.confirm({
      header: 'Remove Two-Factor Authentication',
      message: `Are you sure you want to remove two-factor authentication for ${account.name || account.email}? They will be able to log in with only their password until they set up 2FA again.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Remove 2FA',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.removingTwoFactor.set(true);
        this.error.set(null);
        this.success.set(null);
        this.authApi.adminRemoveTwoFactor(this.employeeId).subscribe({
          next: response => {
            this.removingTwoFactor.set(false);
            this.success.set(response.message || '2FA has been removed successfully.');
            this.employee.update(curr => (curr ? { ...curr, isTwoFactorEnabled: false } : null));
          },
          error: err => {
            this.removingTwoFactor.set(false);
            this.error.set(err.error?.message || 'Failed to remove 2FA.');
          },
        });
      },
    });
  }

  updatePermanentRole(): void {
    const roleId = this.permanentRoleForm.value.roleId;
    if (!roleId || this.permanentRoleForm.invalid) return;
    this.beginSave();
    this.accountsApi.updateRole(this.employeeId, roleId).subscribe({
      next: updatedUser => {
        // Patch the employee signal in place — no full reload needed
        this.employee.set(updatedUser);
        const newRoleId = updatedUser.roles?.[0]?.id ? Number(updatedUser.roles[0].id) : null;
        this.permanentRoleForm.patchValue({ roleId: newRoleId });
        this.success.set('Permanent role updated.');
        this.saving.set(false);
      },
      error: err => this.failSave(err, 'Failed to update permanent role.'),
    });
  }

  assignTemporaryRole(): void {
    if (this.temporaryRoleForm.invalid || !this.canManageTemporaryRoles()) return;
    const value = this.temporaryRoleForm.getRawValue();
    const roleId = value.roleId;
    if (!roleId) {
      this.error.set('Select a temporary role.');
      return;
    }

    const customExpiration = value.durationMinutes === 0;
    if (customExpiration && !value.expiresAtLocal) {
      this.error.set('Choose an expiration date and time.');
      return;
    }

    const expiresAt = customExpiration ? new Date(value.expiresAtLocal!).toISOString() : undefined;
    this.beginSave();
    this.accountsApi
      .assignTemporaryRole(this.employeeId, {
        roleId,
        durationMinutes: customExpiration ? (undefined as unknown as number) : (value.durationMinutes ?? undefined),
        expiresAt,
        reason: value.reason || undefined,
      })
      .subscribe({
        next: assignment => {
          this.success.set(
            `Temporary ${assignment.role?.roleName ?? 'role'} assigned. Permissions are active immediately.`
          );
          this.temporaryRoleForm.reset({
            roleId: null,
            durationMinutes: 480,
            expiresAtLocal: '',
            reason: '',
          });
          // Append the new assignment to the active list — no full reload
          const normalised = {
            ...assignment,
            status: 'active' as const,
          };
          this.assignments.update(current => [...current, normalised]);
          this.saving.set(false);
        },
        error: err => {
          this.temporaryRoleForm.patchValue({ roleId: null });
          this.failSave(
            err,
            'Selected temporary role could not be assigned. Review active roles and try again.'
          );
        },
      });
  }

  revokeTemporaryRole(assignment: TemporaryRoleAssignment): void {
    const roleName = assignment.role?.roleName ?? 'role';
    this.confirmationService.confirm({
      header: 'Remove Temporary Role',
      message: `Are you sure you want to revoke the temporary ${roleName} access for this employee? Permissions will be removed immediately.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Remove Role',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        if (this.saving()) return;
        this.beginSave();
        this.accountsApi
          .revokeTemporaryRole(this.employeeId, assignment.id, 'Manually removed by administrator')
          .subscribe({
            next: () => {
              this.success.set('Temporary role removed. Other active roles remain unchanged.');
              // Remove from active list in place — no full reload
              this.assignments.update(current =>
                current.filter(a => a.id !== assignment.id)
              );
              this.saving.set(false);
              // Refresh only the past-roles panel so the revoked entry appears there
              this.loadPastRoles();
            },
            error: err => this.failSave(err, 'Failed to remove temporary role.'),
          });
      },
    });
  }

  goBack(): void {
    this.router.navigate(['/accounts']);
  }

  private beginSave(): void {
    this.saving.set(true);
    this.error.set(null);
    this.success.set(null);
  }

  private failSave(err: { error?: { message?: string } }, fallback: string): void {
    this.saving.set(false);
    this.error.set(err?.error?.message ?? fallback);
  }
}

