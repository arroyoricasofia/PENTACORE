import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { SkeletonModule } from 'primeng/skeleton';
import { DialogModule } from 'primeng/dialog';
import { MessageModule } from 'primeng/message';
import { ConfirmationService, MessageService } from 'primeng/api';
import { SystemAdminsStore } from '../../store/system-admins.store';

@Component({
  selector: 'app-system-administrator-details-page',
  standalone: true,
  imports: [
    CommonModule,
    ButtonModule,
    ToastModule,
    ConfirmDialogModule,
    SkeletonModule,
    DialogModule,
    MessageModule,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './system-administrator-details-page.html',
  styleUrl: './system-administrator-details-page.scss',
})
export class SystemAdministratorDetailsPage implements OnInit, OnDestroy {
  readonly store = inject(SystemAdminsStore);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private title = inject(Title);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);

  showPasswordDialog = false;

  ngOnInit(): void {
    this.title.setTitle('Administrator Details │ Pentacore');
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.store.loadOne(id);
    }
  }

  ngOnDestroy(): void {
    this.store.clearSelectedAdmin();
    this.store.clearGeneratedPassword();
  }

  goBack(): void {
    this.router.navigate(['administrators']);
  }

  onResetPassword(): void {
    const admin = this.store.selectedAdmin();
    if (!admin) return;

    this.confirmationService.confirm({
      message: `This will generate a new temporary password for ${admin.firstName} ${admin.lastName}. Continue?`,
      header: 'Reset Password',
      icon: 'pi pi-key',
      acceptLabel: 'Reset',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-warning',
      accept: () => {
        this.store.resetPassword(admin.id);
        setTimeout(() => {
          const pwd = this.store.generatedPassword();
          if (pwd) {
            this.showPasswordDialog = true;
          }
        }, 300);
      },
    });
  }

  closePasswordDialog(): void {
    this.showPasswordDialog = false;
    this.store.clearGeneratedPassword();
  }

  onDelete(): void {
    const admin = this.store.selectedAdmin();
    if (!admin) return;

    this.confirmationService.confirm({
      message: `Are you sure you want to permanently delete ${admin.firstName} ${admin.lastName}? This cannot be undone.`,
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
        setTimeout(() => this.router.navigate(['administrators']), 1500);
      },
    });
  }
}
