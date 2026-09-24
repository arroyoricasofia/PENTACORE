import { CommonModule } from '@angular/common';
import {
  Component,
  EventEmitter,
  Input,
  Output,
  OnChanges,
  SimpleChanges,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { RadioButtonModule } from 'primeng/radiobutton';
import { SkeletonModule } from 'primeng/skeleton';
import { TagModule } from 'primeng/tag';

import { ReturnPolicy } from '@pentacore/models';

@Component({
  selector: 'app-return-policy-list-modal',
  imports: [
    DialogModule,
    ButtonModule,
    RadioButtonModule,
    CommonModule,
    FormsModule,
    SkeletonModule,
    TagModule,
  ],
  templateUrl: './return-policy-list-modal.html',
  styleUrl: './return-policy-list-modal.scss',
})
export class ReturnPolicyListModal implements OnChanges {
  readonly skeletonItems = [1, 2, 3];
  readonly dialogStyle = { width: '560px', maxWidth: '92vw' };
  readonly dialogContentStyle = { 'overflow-x': 'hidden' };

  @Input() visible = false;
  @Input() policies: ReturnPolicy[] = [];
  @Input() loading = false;
  @Input() currentPolicyId: number | null = null;
  @Input() currentPolicy: ReturnPolicy | null = null;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() policySelected = new EventEmitter<ReturnPolicy>();

  selectedPolicy: ReturnPolicy | null = null;
  expandedPolicyId: number | null = null;

  ngOnChanges(changes: SimpleChanges): void {
    if (
      changes['visible'] ||
      changes['policies'] ||
      changes['currentPolicyId'] ||
      changes['currentPolicy']
    ) {
      if (this.visible) {
        this.syncSelectedPolicy();
      }
    }
  }

  isCurrentPolicy(policyId: number): boolean {
    const targetId = this.currentPolicyId ?? this.currentPolicy?.id ?? null;
    return targetId != null && targetId === policyId;
  }

  private syncSelectedPolicy(): void {
    const targetId = this.currentPolicyId ?? this.currentPolicy?.id ?? null;
    if (targetId != null && this.policies.length > 0) {
      const match = this.policies.find(p => p.id === targetId);
      if (match) {
        this.selectedPolicy = match;
        return;
      }
    }
    if (targetId == null) {
      this.selectedPolicy = null;
    }
  }

  toggleExpand(policyId: number, event: Event): void {
    event.preventDefault();
    event.stopPropagation();
    this.expandedPolicyId = this.expandedPolicyId === policyId ? null : policyId;
  }

  onApply(): void {
    if (this.selectedPolicy) {
      this.policySelected.emit(this.selectedPolicy);
      this.closeDialog();
    }
  }

  onCancel(): void {
    this.syncSelectedPolicy();
    this.expandedPolicyId = null;
    this.closeDialog();
  }

  onDialogHide(): void {
    this.syncSelectedPolicy();
    this.expandedPolicyId = null;
    this.visibleChange.emit(false);
  }

  private closeDialog(): void {
    this.visible = false;
    this.visibleChange.emit(false);
  }

  stripHtml(html: string): string {
    if (!html) return '';
    const tmp = document.createElement('DIV');
    tmp.innerHTML = html;
    return tmp.textContent || tmp.innerText || '';
  }
}
