import { Component, inject, OnInit } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { TableModule, TableLazyLoadEvent } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { MenuModule } from 'primeng/menu';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { AutoCompleteModule, AutoCompleteCompleteEvent } from 'primeng/autocomplete';
import { DialogModule } from 'primeng/dialog';
import { MessageModule } from 'primeng/message';
import { ConfirmationService, MessageService, MenuItem } from 'primeng/api';
import { SystemAdminsStore } from '../../store/system-admins.store';
import { AddSystemAdministratorDialog } from '../add-system-administrator-dialog/add-system-administrator-dialog';
import { User } from '@pentacore/models';

@Component({
  selector: 'app-system-administrators-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    ButtonModule,
    InputTextModule,
    MenuModule,
    TagModule,
    ToastModule,
    ConfirmDialogModule,
    InputGroupModule,
    InputGroupAddonModule,
    AutoCompleteModule,
    DialogModule,
    MessageModule,
    AddSystemAdministratorDialog,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './system-administrators-page.html',
  styleUrl: './system-administrators-page.scss',
})
export class SystemAdministratorsPage implements OnInit {
  readonly store = inject(SystemAdminsStore);
  private title = inject(Title);
  private router = inject(Router);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);

  showAddDialog = false;
  searchQuery = '';
  searchSuggestions: string[] = [];
  showPasswordDialog = false;

  ngOnInit(): void {
    this.title.setTitle('System Administrators │ Pentacore');
    this.store.load(this.store.apiParams);
  }

  onPageChange(event: TableLazyLoadEvent): void {
    const rows = event.rows ?? 20;
    const first = Array.isArray(event.first) ? event.first[0] : (event.first ?? 0);
    this.store.setPage(Math.floor(first / rows) + 1);
    this.store.setPageSize(rows);
  }

  onSearch(event: AutoCompleteCompleteEvent): void {
    const q = event.query.toLowerCase();
    this.searchSuggestions = [
      ...new Set(
        this.store
          .admins()
          .filter(
            (a) =>
              a.firstName?.toLowerCase().includes(q) ||
              a.lastName?.toLowerCase().includes(q) ||
              a.email?.toLowerCase().includes(q)
          )
          .map((a) => `${a.firstName ?? ''} ${a.lastName ?? ''}`.trim())
      ),
    ];
  }

  onSearchClear(): void {
    this.searchQuery = '';
  }

  buildActionItems(admin: User): MenuItem[] {
    return [
      {
        label: 'View Details',
        icon: 'pi pi-eye',
        command: () => this.navigateToDetails(admin.id),
      },
      {
        separator: true,
      },
      {
        label: 'Delete',
        icon: 'pi pi-trash',
        styleClass: 'danger-item',
        command: () => this.confirmDelete(admin),
      },
    ];
  }

  navigateToDetails(id: string): void {
    this.router.navigate(['administrators', id]);
  }

  onAdminCreated(): void {
    this.store.load(this.store.apiParams);

    // Wait a tick for the generatedPassword to be set in the store
    setTimeout(() => {
      const pwd = this.store.generatedPassword();
      if (pwd) {
        this.showPasswordDialog = true;
      } else {
        this.messageService.add({
          severity: 'success',
          summary: 'Administrator Created',
          detail: 'The system administrator has been added.',
          life: 4000,
        });
      }
    }, 300);
  }

  closePasswordDialog(): void {
    this.showPasswordDialog = false;
    this.store.clearGeneratedPassword();
  }

  confirmDelete(admin: User): void {
    this.confirmationService.confirm({
      message: `Are you sure you want to delete ${admin.firstName} ${admin.lastName}? This action cannot be undone.`,
      header: 'Delete Administrator',
      icon: 'pi pi-trash',
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        this.store.delete(admin.id);
        this.messageService.add({
          severity: 'warn',
          summary: 'Administrator Deleted',
          detail: `${admin.firstName} ${admin.lastName} has been removed.`,
          life: 4000,
        });
      },
    });
  }
}
