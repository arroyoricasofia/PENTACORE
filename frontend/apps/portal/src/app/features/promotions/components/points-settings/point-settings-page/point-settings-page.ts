import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit } from '@angular/core';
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
import { ConfirmationService, MessageService, MenuItem } from 'primeng/api';
import { MenuModule } from 'primeng/menu';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';

interface PointSetting {
  category: string;
  baseRulePoints: number;
  baseRuleAmount: number;
  incrementalRulePoints: number;
  incrementalRuleAmount: number;
  status: 'Active' | 'Disabled';
}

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
    MenuModule,
    ConfirmDialogModule,
    ToastModule,
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './point-settings-page.html',
  styleUrl: './point-settings-page.scss',
})
export class PointSettingsPage implements OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Point Settings | Pentacore');
  }

  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  suggestions: string[] = [];

  settings: PointSetting[] = [
    {
      category: 'Marine Laminated Plywood',
      baseRulePoints: 100,
      baseRuleAmount: 4000.0,
      incrementalRulePoints: 10,
      incrementalRuleAmount: 150,
      status: 'Active',
    },
  ];

  filterForm = {
    category: null,
    status: null,
    sortBy: null,
  };

  statusOptions = [
    { label: 'Active', value: 'active' },
    { label: 'Disabled', value: 'disabled' },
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

  onView(setting: PointSetting): void {
    this.router.navigate(['/promotions/points-settings/settings'], {
      queryParams: { mode: 'view', category: setting.category },
    });
  }

  buildActionItems(setting: PointSetting): MenuItem[] {
    const isActive = setting.status === 'Active';
    return [
      {
        label: 'Edit',
        icon: 'pi pi-pencil',
        command: () =>
          this.router.navigate(['/promotions/points-settings/settings'], {
            queryParams: { mode: 'edit', category: setting.category },
          }),
      },
      {
        label: isActive ? 'Disable' : 'Enable',
        icon: isActive ? 'pi pi-ban' : 'pi pi-check-circle',
        command: () => this.onToggleStatus(setting),
      },
      {
        label: 'Delete',
        icon: 'pi pi-trash',
        styleClass: 'menu-danger',
        command: () => this.onDelete(setting),
      },
    ];
  }

  onToggleStatus(setting: PointSetting): void {
    const isActive = setting.status === 'Active';
    this.confirmationService.confirm({
      message: `Are you sure you want to ${isActive ? 'disable' : 'enable'} the rule for "${setting.category}"?`,
      header: isActive ? 'Disable Rule' : 'Enable Rule',
      icon: isActive ? 'pi pi-ban' : 'pi pi-check-circle',
      acceptLabel: 'Yes',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        setting.status = isActive ? 'Disabled' : 'Active';
        this.messageService.add({
          severity: isActive ? 'warn' : 'success',
          summary: isActive ? 'Rule Disabled' : 'Rule Enabled',
          detail: `"${setting.category}" rule has been ${isActive ? 'disabled' : 'enabled'}.`,
          life: 4000,
        });
      },
    });
  }

  onDelete(setting: PointSetting): void {
    this.confirmationService.confirm({
      message: `Permanently delete the rule for "${setting.category}"? This cannot be undone.`,
      header: 'Delete Rule',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.settings = this.settings.filter(s => s.category !== setting.category);
        this.messageService.add({
          severity: 'error',
          summary: 'Rule Deleted',
          detail: `"${setting.category}" rule has been deleted.`,
          life: 4000,
        });
      },
    });
  }
}
