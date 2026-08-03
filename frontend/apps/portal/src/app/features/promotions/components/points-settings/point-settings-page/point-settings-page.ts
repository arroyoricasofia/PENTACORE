import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { SelectModule } from 'primeng/select';
import { FormsModule } from '@angular/forms';
import { TagModule } from 'primeng/tag';
import { ConfirmationService, MessageService, MenuItem } from 'primeng/api';
import { MenuModule } from 'primeng/menu';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import {
  PointsSettingsApiService,
  PointSettingRecord,
} from '../../../services/points-settings-api';
import { PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../../core/services/auth-service';
import {BrandThemeService} from '../../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-point-settings-page',
  imports: [
    CommonModule,
    TableModule,
    ButtonModule,
    InputTextModule,
    AutoCompleteModule,
    InputGroupModule,
    InputGroupAddonModule,
    SelectModule,
    FormsModule,
    TagModule,
    MenuModule,
    ConfirmDialogModule,
    ToastModule,
  ],
  providers: [MessageService],
  templateUrl: './point-settings-page.html',
  styleUrl: './point-settings-page.scss',
})
export class PointSettingsPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private pointSettingsApi = inject(PointsSettingsApiService);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private cdr = inject(ChangeDetectorRef);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  settings: PointSettingRecord[] = [];
  loading = false;
  suggestions: string[] = [];

  ngOnInit(): void {
    this.titleService.setTitle(`Point Settings | ${this.brandThemeService.companyName()}`);
    this.loadSettings();
  }

  loadSettings(): void {
    this.loading = true;
    this.pointSettingsApi.getAll({ query: undefined, page: 1, pageSize: 50 }).subscribe({
      next: res => {
        this.settings = res.settings;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: err => {
        console.error('Error loading point settings', err);
        this.messageService.add({
          severity: 'error',
          summary: 'Load Failed',
          detail: 'Failed to load point settings. Please refresh and try again.',
        });
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  filterForm = {
    category: null,
    status: null,
    sortBy: null,
  };

  statusOptions = [
    { label: 'Active', value: 'active' },
    { label: 'Disabled', value: 'inactive' },
  ];

  sortOptions = [
    { label: 'A-Z', value: 'asc' },
    { label: 'Z-A', value: 'desc' },
  ];

  categoryOptions = [
    { label: 'Marine Laminated Plywood', value: 'marine' },
    { label: 'Hardware', value: 'hardware' },
    { label: 'Paint', value: 'paint' },
  ];

  onSearch(event: { query: string }): void {
    this.suggestions = this.settings
      .map(s => s.category)
      .filter(c => c.toLowerCase().includes(event.query.toLowerCase()));
  }

  onCreateNew(): void {
    this.router.navigate(['/promotions/points-settings/settings']);
  }

  onView(setting: PointSettingRecord): void {
    this.router.navigate(['/promotions/points-settings/settings'], {
      queryParams: { mode: 'view', id: setting.id },
    });
  }

  buildActionItems(setting: PointSettingRecord): MenuItem[] {
    const isActive = setting.status === 'active';
    return [
      {
        label: 'Edit',
        icon: 'pi pi-pencil',
        visible: this.authService.hasPermission(PermissionAction.SETTINGS_UPDATE),
        command: () =>
          this.router.navigate(['/promotions/points-settings/settings'], {
            queryParams: { mode: 'edit', id: setting.id },
          }),
      },
      {
        label: isActive ? 'Disable' : 'Enable',
        icon: isActive ? 'pi pi-ban' : 'pi pi-check-circle',
        visible: this.authService.hasPermission(PermissionAction.SETTINGS_UPDATE),
        command: () => this.onToggleStatus(setting),
      },
      {
        label: 'Delete',
        icon: 'pi pi-trash',
        styleClass: 'menu-danger',
        visible: this.authService.hasPermission(PermissionAction.SETTINGS_UPDATE),
        command: () => this.onDelete(setting),
      },
    ];
  }

  onToggleStatus(setting: PointSettingRecord): void {
    const isActive = setting.status === 'active';
    this.confirmationService.confirm({
      message: `Are you sure you want to ${isActive ? 'disable' : 'enable'} the rule for "${setting.category}"?`,
      header: isActive ? 'Disable Rule' : 'Enable Rule',
      icon: isActive ? 'pi pi-ban' : 'pi pi-check-circle',
      acceptLabel: 'Yes',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.pointSettingsApi.toggleStatus(setting.id).subscribe({
          next: () => {
            this.loadSettings();
            this.messageService.add({
              severity: isActive ? 'warn' : 'success',
              summary: isActive ? 'Rule Disabled' : 'Rule Enabled',
              detail: `"${setting.category}" rule has been ${isActive ? 'disabled' : 'enabled'}.`,
              life: 4000,
            });
          },
          error: () => {
            this.messageService.add({
              severity: 'error',
              summary: 'Status Update Failed',
              detail: `The rule for "${setting.category}" could not be updated.`,
              life: 4000,
            });
          },
        });
      },
    });
  }

  onDelete(setting: PointSettingRecord): void {
    this.confirmationService.confirm({
      message: `Permanently delete the rule for "${setting.category}"? This cannot be undone.`,
      header: 'Delete Rule',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.pointSettingsApi.delete(setting.id).subscribe({
          next: () => {
            this.loadSettings();
            this.messageService.add({
              severity: 'error',
              summary: 'Rule Deleted',
              detail: `"${setting.category}" rule has been deleted.`,
              life: 4000,
            });
          },
          error: () => {
            this.messageService.add({
              severity: 'error',
              summary: 'Delete Failed',
              detail: `The rule for "${setting.category}" could not be deleted.`,
              life: 4000,
            });
          },
        });
      },
    });
  }
}
