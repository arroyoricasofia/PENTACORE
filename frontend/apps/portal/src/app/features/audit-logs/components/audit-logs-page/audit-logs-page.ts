import { Component, inject, OnInit } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { TableModule, TableLazyLoadEvent } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { DialogModule } from 'primeng/dialog';
import { CheckboxModule } from 'primeng/checkbox';
import { SelectModule } from 'primeng/select';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { AutoCompleteModule, AutoCompleteCompleteEvent } from 'primeng/autocomplete';
import { DatePickerModule } from 'primeng/datepicker';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { AuditLogsStore } from '../../store/audit-logs.store';
import { AuditLogDetailsModal } from '../audit-log-details-modal/audit-log-details-modal';
import { PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';

@Component({
  selector: 'app-audit-logs-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    TableModule,
    ButtonModule,
    InputTextModule,
    DialogModule,
    CheckboxModule,
    SelectModule,
    InputGroupModule,
    InputGroupAddonModule,
    AutoCompleteModule,
    DatePickerModule,
    ToastModule,
    AuditLogDetailsModal,
  ],
  providers: [MessageService],
  templateUrl: './audit-logs-page.html',
  styleUrl: './audit-logs-page.scss',
})
export class AuditLogsPage implements OnInit {
  readonly store = inject(AuditLogsStore);
  private title = inject(Title);
  private messageService = inject(MessageService);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  isFilterVisible = false;
  searchQuery = '';
  searchSuggestions: string[] = [];

  selectedSort: string | null = null;
  sortOptions = [
    { label: 'Latest', value: 'latest' },
    { label: 'Oldest', value: 'oldest' },
  ];

  startDate: Date | null = null;
  endDate: Date | null = null;

  selectedPreset: string | null = null;
  presetOptions = [
    { label: 'Today', value: 'today' },
    { label: 'Last 7 Days', value: '7days' },
    { label: 'Last 30 Days', value: '30days' },
  ];

  ngOnInit(): void {
    this.title.setTitle('Audit Logs │ Pentacore');
    this.store.load(this.store.apiParams);
  }

  onPageChange(event: TableLazyLoadEvent): void {
    const rows = event.rows ?? 20;
    const first = Array.isArray(event.first) ? event.first[0] : (event.first ?? 0);
    const pageIndex = Math.floor(first / rows);
    this.store.setPage(pageIndex + 1);
    this.store.setPageSize(rows);
  }

  onSearch(event: AutoCompleteCompleteEvent): void {
    const query = event.query.toLowerCase();
    this.searchSuggestions = [
      ...new Set(
        this.store
          .logs()
          .filter(
            (log) =>
              log.event.toLowerCase().includes(query) ||
              log.auditableType.toLowerCase().includes(query),
          )
          .flatMap((log) => [log.event, log.auditableType]),
      ),
    ];
  }

  onSearchClear(): void {
    this.searchQuery = '';
  }

  showFilter(): void {
    this.isFilterVisible = true;
  }

  applyFilter(): void {
    this.isFilterVisible = false;
  }

  resetFilter(): void {
    this.selectedSort = null;
    this.startDate = null;
    this.endDate = null;
    this.selectedPreset = null;
    this.isFilterVisible = false;
  }

  openDetails(id: number): void {
    this.store.openDetails(id);
  }

  onDetailsClose(visible: boolean): void {
    if (!visible) {
      this.store.closeDetails();
    }
  }

  onDeleteLog(id: number): void {
    this.store.delete(id);
    this.messageService.add({
      severity: 'success',
      summary: 'Deleted',
      detail: 'Audit log has been deleted.',
      life: 3000,
    });
  }
}
