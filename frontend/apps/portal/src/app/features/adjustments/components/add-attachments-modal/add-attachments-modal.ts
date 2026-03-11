import { Component, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { SelectOrdersModal } from '../select-orders-modal/select-orders-modal';

export interface AddedAttachment {
  name: string;
  meta: string;
  type: 'image' | 'document' | 'order';
}

@Component({
  selector: 'app-add-attachments-modal',
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    ButtonModule,
    InputTextModule,
    SelectOrdersModal,
  ],
  templateUrl: './add-attachments-modal.html',
  styleUrl: './add-attachments-modal.scss',
})
export class AddAttachmentsModal {
  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() attachmentsAdded = new EventEmitter<AddedAttachment[]>();

  selectedType: 'image' | 'link' | null = null;
  isDragOver = false;
  linkValue = '';
  showSelectOrders = false;

  selectType(type: 'image' | 'link'): void {
    this.selectedType = this.selectedType === type ? null : type;
    this.linkValue = '';
    if (type === 'link' && this.selectedType === 'link') {
      this.showSelectOrders = true;
    }
  }

  onOrdersSelected(attachments: AddedAttachment[]): void {
    this.attachmentsAdded.emit(attachments);
    this.close();
  }

  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = true;
  }

  onDragLeave(): void {
    this.isDragOver = false;
  }

  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver = false;
    const files = Array.from(event.dataTransfer?.files ?? []);
    this.processFiles(files);
  }

  onFileInputChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    this.processFiles(files);
    input.value = '';
  }

  private processFiles(files: File[]): void {
    const attachments: AddedAttachment[] = files.map((file) => ({
      name: file.name,
      meta: `${Math.round(file.size / 1024)} kb`,
      type: 'image',
    }));
    this.attachmentsAdded.emit(attachments);
    this.close();
  }

  onAddLink(): void {
    if (!this.linkValue.trim()) return;
    this.attachmentsAdded.emit([
      {
        name: this.linkValue.trim(),
        meta: 'Order ID:',
        type: 'order',
      },
    ]);
    this.close();
  }

  close(): void {
    this.selectedType = null;
    this.linkValue = '';
    this.visibleChange.emit(false);
  }
}
