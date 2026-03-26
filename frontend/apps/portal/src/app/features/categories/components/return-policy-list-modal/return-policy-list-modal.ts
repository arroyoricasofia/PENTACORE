import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { Component, EventEmitter, Input, Output, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { RadioButtonModule } from 'primeng/radiobutton';

import { ReturnPolicy } from '@pentacore/models';
@Component({
  selector: 'app-return-policy-list-modal',
  imports: [DialogModule, ButtonModule, RadioButtonModule, CommonModule, FormsModule],
  templateUrl: './return-policy-list-modal.html',
  styleUrl: './return-policy-list-modal.scss',
})
export class ReturnPolicyListModal implements OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Return Policies | Pentacore');
  }

  @Input() visible = false;
  @Input() policies: ReturnPolicy[] = [];
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() policySelected = new EventEmitter<ReturnPolicy>();

  selectedPolicy: ReturnPolicy | null = null;
  expandedPolicyId: number | null = null;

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

  stripHtml(html: string): string {
    if (!html) return '';
    const tmp = document.createElement('DIV');
    tmp.innerHTML = html;
    return tmp.textContent || tmp.innerText || '';
  }
}
