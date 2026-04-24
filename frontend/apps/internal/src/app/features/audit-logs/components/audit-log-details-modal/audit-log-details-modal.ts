import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { AuditLog } from '@pentacore/models';

@Component({
  selector: 'app-audit-log-details-modal',
  standalone: true,
  imports: [CommonModule, DialogModule, ButtonModule],
  templateUrl: './audit-log-details-modal.html',
  styleUrl: './audit-log-details-modal.scss',
})
export class AuditLogDetailsModal {
  @Input() log: AuditLog | null = null;
  @Input() visible = false;
  @Input() loading = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() deleteLog = new EventEmitter<number>();

  close(): void {
    this.visibleChange.emit(false);
  }

  onDelete(): void {
    if (this.log) {
      this.deleteLog.emit(this.log.id);
    }
  }

  formatJson(value: Record<string, unknown> | null): string {
    if (!value) return '—';
    return JSON.stringify(value, null, 2);
  }
}
