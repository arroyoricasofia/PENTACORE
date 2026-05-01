import { CommonModule, isPlatformBrowser } from '@angular/common';
import { Component, inject, OnInit, signal, PLATFORM_ID } from '@angular/core';
import { ActivatedRoute, Router, RouterOutlet } from '@angular/router';
import { RefundRequest, RefundRequestStatus } from '@pentacore/models';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ReturnsTabs } from '../returns-tabs/returns-tabs';
import { ReturnsApiService } from '../../services/returns-api.service';

@Component({
  selector: 'app-returns-container-page',
  standalone: true,
  imports: [RouterOutlet, CommonModule,
    ButtonModule,
    ConfirmDialogModule,
    ToastModule,
    ReturnsTabs],
  providers: [ConfirmationService, MessageService],
  templateUrl: './returns-container-page.html',
  styleUrl: './returns-container-page.scss',
})
export class ReturnsContainerPage implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private returnsApiService = inject(ReturnsApiService);
  private platformId = inject(PLATFORM_ID);
 
  returnId: string | null = null;
  activeTab: 0 | 1 = 0;
  refundRequest = signal<RefundRequest | null>(null);
  readonly Status = RefundRequestStatus;
 
  ngOnInit(): void {
    this.returnId = this.route.snapshot.paramMap.get('return_id');
   
    if (this.returnId && isPlatformBrowser(this.platformId)) {
      this.loadReturn(Number(this.returnId));
    }

    const childPath = this.route.snapshot.firstChild?.routeConfig?.path;
    this.activeTab = childPath === 'timeline' ? 1 : 0;
 
    this.router.events.subscribe(() => {
      const path = this.route.snapshot.firstChild?.routeConfig?.path;
      this.activeTab = path === 'timeline' ? 1 : 0;
    });
  }

  loadReturn(id: number) {
    this.returnsApiService.getReturn(id).subscribe({
      next: (res) => {
        this.refundRequest.set(res);
      },
      error: (err) => {
        if (err.status === 404) {
          this.router.navigate(['/error/404']);
        } else {
          console.error('Failed to load return details:', err);
          this.messageService.add({
            severity: 'error',
            summary: 'Return Details Unavailable',
            detail: err.error?.message || 'Unable to load the selected refund request.',
          });
        }
      }
    });
  }
 
  get pageTitle(): string {
    return this.activeTab === 0 ? 'Refund Details' : 'Request Details';
  }
 
  onCancelRequest(): void {
    const req = this.refundRequest();
    if (!req) return;

    this.confirmationService.confirm({
      header: 'Cancel Return Request',
      message: `Are you sure you want to cancel refund request REQ-${String(req.id).padStart(3, '0')}? This action cannot be undone.`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes, Cancel',
      rejectLabel: 'Keep Request',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-outlined',
      accept: () => {
        this.returnsApiService.cancelReturn(Number(req.id)).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Request Cancelled',
              detail: `Refund request REQ-${String(req.id).padStart(3, '0')} has been cancelled.`,
              life: 4000,
            });
            // Redirection as requested
            this.router.navigate(['/account/returns']);
          },
          error: (err) => {
            this.messageService.add({
              severity: 'error',
              summary: 'Cancellation Failed',
              detail: err.error?.message || 'Could not cancel the request. It might have reached a finalized state.',
            });
          }
        });
      },
    });
  }}
