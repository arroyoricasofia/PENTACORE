import { Component, EventEmitter, inject, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { TextareaModule } from 'primeng/textarea';
import { MessageModule } from 'primeng/message';
import { RolesApiService } from '../../services/roles-api';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-create-roles',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DialogModule,
    ButtonModule,
    InputTextModule,
    TextareaModule,
    MessageModule,
  ],
  templateUrl: './create-roles.html',
  styleUrl: './create-roles.scss',
})
export class CreateRoles {
  private readonly rolesApi = inject(RolesApiService);

  @Output() roleCreated = new EventEmitter<{ roleName: string; briefDescription: string }>();
  @Output() closed = new EventEmitter<void>();

  visible = false;
  roleName = '';
  briefDescription = '';
  errorMessage: string | null = null;
  loading = false;

  open() {
    this.visible = true;
  }
  createRole() {
    if (!this.roleName.trim()) {
      this.errorMessage = 'Role Name is required.';
      return;
    }

    this.loading = true;
    this.errorMessage = null;

    // Permissions are empty for a new role creation
    this.rolesApi.create({ name: this.roleName, permissions: [] }).subscribe({
      next: () => {
        this.roleCreated.emit({
          roleName: this.roleName,
          briefDescription: this.briefDescription,
        });

        this.reset();
        this.visible = false;
        this.loading = false;
      },
      error: () => {
        this.errorMessage = 'Failed to create role. Please try again.';
        this.loading = false;
      },
    });
  }

  closeModal() {
    this.visible = false;
    this.closed.emit();
    this.reset();
  }

  private reset() {
    this.roleName = '';
    this.briefDescription = '';
    this.errorMessage = null;
  }
}