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

/**
 * BACKEND LIMITATION — No Attachment Upload Endpoint:
 *
 * This component cannot be fully wired to the backend because no attachment
 * upload endpoint exists and the adjustment creation schema does not support
 * attachments. The following files were checked to confirm this limitation:
 *
 * - `backend/api/start/routes.ts` — No route for adjustment attachments.
 *   The only file upload route is `POST products/:product_id/images`
 *   (product images only, enforces `{ size: '4mb', extnames: ['jpg','png','jpeg'] }`).
 * - `packages/validators/src/adjustment/adjustment_create_request.validator.ts` —
 *   `AdjustmentCreateRequestSchema` accepts only `warehouseId`,
 *   `warehouseSupervisorId`, `reason`, and `items[]`. No `attachments` field.
 * - `frontend/.../adjustments/services/adjustment-api.ts` —
 *   `AdjustmentApiService` has no `uploadAttachment()` method.
 *
 * The UI file selection and local file management behavior is retained so
 * the interface remains functional for when the backend adds support.
 *
 * REQUIRED BACKEND WORK before this modal can persist files:
 * 1. Add a `POST adjustments/:id/attachments` route in `routes.ts`
 * 2. Add a controller method with `request.file()` validation
 * 3. Add a service method to store the file and associate it with the adjustment
 * 4. Add an `attachments` field or separate DTO for the response
 * 5. Add an `AdjustmentApiService.uploadAttachment()` method in the frontend
 */

/**
 * PROVISIONAL DEFAULTS — These constants are NOT mirrored from a backend
 * attachment validator (none exists). They use the product image upload
 * constraints (`4mb`, `['jpg','png','jpeg']`) as a baseline, extended with
 * common document types. These MUST be updated once the backend defines its
 * own attachment upload validator with specific extension and size constraints.
 */
const MAX_FILE_SIZE_BYTES = 4 * 1024 * 1024; // 4 MB — provisional, matches product image limit
const ALLOWED_EXTENSIONS = [
  'jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg',  // image types (provisional)
  'pdf', 'doc', 'docx', 'xls', 'xlsx', 'csv', 'txt',  // document types (provisional)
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

  // ── Drag & drop ────────────────────────────────────────────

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

  // ── File validation & selection ────────────────────────────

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

      // Avoid duplicates by name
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

  // ── Confirm & emit ─────────────────────────────────────────

  /**
   * Emits selected files as `AddedAttachment[]` to the parent component.
   *
   * BACKEND LIMITATION: These attachments are NOT uploaded to any backend
   * storage. They exist only as local UI state in the parent component and
   * will be lost on page refresh or form submission. The adjustment creation
   * payload (`AdjustmentCreateRequest`) has no `attachments` field, so these
   * cannot be persisted to the database.
   *
   * Once a backend attachment upload endpoint is implemented, this method
   * should upload each file via `AdjustmentApiService.uploadAttachment()`
   * and emit the backend-returned attachment references instead.
   */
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

  // ── Modal lifecycle ────────────────────────────────────────

  close(): void {
    this.selectedType = null;
    this.selectedFiles = [];
    this.errorMessage = '';
    this.isProcessing = false;
    this.isDragOver = false;
    this.visibleChange.emit(false);
  }

  // ── Helpers ────────────────────────────────────────────────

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
