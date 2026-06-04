import { Component, inject, OnInit, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { SkeletonModule } from 'primeng/skeleton';
import { TooltipModule } from 'primeng/tooltip';
import { FacebookPagesApiService, FacebookPageDto } from '../../services/facebook-pages-api';
import { PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';

@Component({
  selector: 'app-facebook-pages',
  standalone: true,
  imports: [
    CommonModule,
    ConfirmDialogModule,
    ToastModule,
    ButtonModule,
    TagModule,
    SkeletonModule,
    TooltipModule,
  ],
  providers: [MessageService],
  templateUrl: './facebook-pages.html',
  styleUrl: './facebook-pages.scss',
})
export class FacebookPages implements OnInit {
  private router = inject(Router);
  private api = inject(FacebookPagesApiService);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  private title = inject(Title);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  pages = signal<FacebookPageDto[]>([]);
  isLoading = signal(true);

  ngOnInit() {
    this.title.setTitle('Facebook Pages │ Pentacore');
    this.loadPages();
  }

  loadPages() {
    this.isLoading.set(true);
    this.api.getAll().subscribe({
      next: data => {
        this.pages.set(data);
        this.isLoading.set(false);
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load Facebook Pages.',
        });
        this.isLoading.set(false);
      },
    });
  }

  navigateToCreate() {
    this.router.navigate(['/facebook-pages/create']);
  }

  navigateToEdit(page: FacebookPageDto) {
    this.router.navigate(['/facebook-pages/edit', page.id]);
  }

  confirmDelete(page: FacebookPageDto) {
    this.confirmationService.confirm({
      message: `Are you sure you want to delete "${page.name || page.pageId}"? This will disconnect this Facebook page.`,
      header: 'Delete Facebook Page',
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        this.api.delete(page.id).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Deleted',
              detail: 'Facebook page has been removed.',
            });
            this.pages.update(pages => pages.filter(p => p.id !== page.id));
          },
          error: () => {
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: 'Failed to delete Facebook page.',
            });
          },
        });
      },
    });
  }
}
