import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { RadioButtonModule } from 'primeng/radiobutton';

export interface ReturnPolicy {
  id: string;
  name: string;
  content: string;
  description?: string;
}
@Component({
  selector: 'app-return-policy-list-modal',
  imports: [DialogModule, ButtonModule, RadioButtonModule, CommonModule, FormsModule],
  templateUrl: './return-policy-list-modal.html',
  styleUrl: './return-policy-list-modal.scss',
})
export class ReturnPolicyListModal {
  @Input() visible = false;
  @Input() policies: ReturnPolicy[] = [];
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() policySelected = new EventEmitter<ReturnPolicy>();

  selectedPolicy: ReturnPolicy | null = null;
  expandedPolicyId: string | null = null;

  toggleExpand(policyId: string, event: Event): void {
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
    this.selectedPolicy = null;
    this.expandedPolicyId = null;
    this.closeDialog();
  }

  onDialogHide(): void {
    this.selectedPolicy = null;
    this.expandedPolicyId = null;
    this.visibleChange.emit(false);
  }

  private closeDialog(): void {
    this.visible = false;
    this.visibleChange.emit(false);
  }
}
