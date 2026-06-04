import { Title } from '@angular/platform-browser';
import { Component, EventEmitter, Input, Output, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { ProgressSpinnerModule } from 'primeng/progressspinner';
import { SelectOrdersModal } from '../select-orders-modal/select-orders-modal';

export interface AddedAttachment {
  name: string;
  meta: string;
  type: 'image' | 'document' | 'order';
  orderId?: string;
}

interface SelectedFile {
  file: File;
  name: string;
  size: string;
  fileType: 'image' | 'document';
}

const MAX_FILE_SIZE_BYTES = 4 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [
  'jpg',
  'jpeg',
  'png',
  'gif',
  'bmp',
  'webp',
  'svg',
  'pdf',
  'doc',
  'docx',
  'xls',
  'xlsx',
  'csv',
  'txt',
];

@Component({
  selector: 'app-add-attachments-modal',
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    ButtonModule,
    InputTextModule,
    ProgressSpinnerModule,
    SelectOrdersModal,
  ],
  templateUrl: './add-attachments-modal.html',
  styleUrl: './add-attachments-modal.scss',
})
export class AddAttachmentsModal implements OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Add Attachments | Pentacore');
  }

  @Input() visible = false;
  @Output() visibleChange = new EventEmitter<boolean>();
  @Output() attachmentsAdded = new EventEmitter<AddedAttachment[]>();

  selectedType: 'image' | 'link' | null = null;
  isDragOver = false;
  showSelectOrders = false;
  isProcessing = false;
  errorMessage = '';
  selectedFiles: SelectedFile[] = [];

  selectType(type: 'image' | 'link'): void {
    this.selectedType = this.selectedType === type ? null : type;
    this.errorMessage = '';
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
    this.addFiles(files);
  }

  onFileInputChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    this.addFiles(files);
    input.value = '';
  }

  private addFiles(files: File[]): void {
    this.errorMessage = '';
    const errors: string[] = [];

    for (const file of files) {
      const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
      if (!ALLOWED_EXTENSIONS.includes(ext)) {
        errors.push(`"${file.name}" has an unsupported file type.`);
        continue;
      }
      if (file.size > MAX_FILE_SIZE_BYTES) {
        errors.push(`"${file.name}" exceeds the 4 MB size limit.`);
        continue;
      }

      if (this.selectedFiles.some(sf => sf.name === file.name)) {
        continue;
      }

      this.selectedFiles.push({
        file,
        name: file.name,
        size: this.formatFileSize(file.size),
        fileType: file.type.startsWith('image/') ? 'image' : 'document',
      });
    }

    if (errors.length > 0) {
      this.errorMessage = errors.join(' ');
    }
  }

  removeSelectedFile(index: number): void {
    this.selectedFiles.splice(index, 1);
    this.errorMessage = '';
  }

  confirmAttachments(): void {
    if (this.selectedFiles.length === 0) return;

    this.isProcessing = true;

    const attachments: AddedAttachment[] = this.selectedFiles.map(sf => ({
      name: sf.name,
      meta: sf.size,
      type: sf.fileType,
    }));

    this.attachmentsAdded.emit(attachments);
    this.isProcessing = false;
    this.close();
  }

  close(): void {
    this.selectedType = null;
    this.selectedFiles = [];
    this.errorMessage = '';
    this.isProcessing = false;
    this.isDragOver = false;
    this.visibleChange.emit(false);
  }

  getFileIcon(fileType: 'image' | 'document'): string {
    return fileType === 'image' ? 'pi pi-image' : 'pi pi-file';
  }

  private formatFileSize(bytes: number): string {
    if (bytes < 1024) return `${bytes} B`;
    const kb = bytes / 1024;
    if (kb < 1024) return `${Math.round(kb)} KB`;
    return `${(kb / 1024).toFixed(1)} MB`;
  }
}
