import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { Component, inject, OnInit, ChangeDetectorRef } from '@angular/core';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ConfirmationService, MessageService, MenuItem } from 'primeng/api';
import { MenuModule } from 'primeng/menu';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { MessageModule } from 'primeng/message';

import { EventsApiService, EventRecord } from '../../../services/events-api';
import { PromotionStatus, PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../../core/services/auth-service';
import {BrandThemeService} from '../../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-events-upcoming-page',
  imports: [
    TableModule,
    TagModule,
    ButtonModule,
    CommonModule,
    MenuModule,
    ConfirmDialogModule,
    ToastModule,
    MessageModule,
  ],
  providers: [MessageService],
  templateUrl: './events-upcoming-page.html',
  styleUrl: './events-upcoming-page.scss',
})
export class EventsUpcomingPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);
  private eventApi = inject(EventsApiService);
  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);
  private cdr = inject(ChangeDetectorRef);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  events: EventRecord[] = [];
  loading = false;
  apiError: string | null = null;

  ngOnInit(): void {
    this.titleService.setTitle(`Upcoming Events | ${this.brandThemeService.companyName()}`);
    this.loadEvents();
  }

  loadEvents(): void {
    this.loading = true;
    this.apiError = null;
    this.eventApi.getByStatus(PromotionStatus.SCHEDULED).subscribe({
      next: res => {
        this.events = res.events;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: err => {
        console.error('Error loading upcoming events', err);
        this.loading = false;
        this.apiError = 'Unable to retrieve upcoming events. Please try again later.';
        this.messageService.add({
          severity: 'error',
          summary: 'Load Failed',
          detail: 'Unable to retrieve upcoming events. Please try again later.',
          life: 5000,
        });
        this.cdr.detectChanges();
      },
    });
  }

  onViewEvent(event: EventRecord): void {
    this.router.navigate(['/promotions/events', event.id]);
  }

  buildActionItems(event: EventRecord): MenuItem[] {
    const isEnded = event.status === PromotionStatus.ENDED;
    return [
      {
        label: 'Edit Event',
        icon: 'pi pi-pencil',
        visible: this.authService.hasPermission(PermissionAction.EVENT_MANAGE),
        command: () =>
          this.router.navigate(['/promotions/events/create'], {
            queryParams: { mode: 'edit', id: event.id },
          }),
      },
      {
        label: 'Duplicate',
        icon: 'pi pi-copy',
        visible: this.authService.hasPermission(PermissionAction.EVENT_MANAGE),
        command: () => this.onDuplicate(event),
      },
      ...(!isEnded
        ? [
            {
              label: event.status === PromotionStatus.ACTIVE ? 'Deactivate' : 'Activate',
              icon: event.status === PromotionStatus.ACTIVE ? 'pi pi-ban' : 'pi pi-check-circle',
              visible: this.authService.hasPermission(PermissionAction.EVENT_MANAGE),
              command: () => this.onToggleStatus(event),
            },
          ]
        : []),
      {
        label: 'Delete',
        icon: 'pi pi-trash',
        styleClass: 'menu-danger',
        visible: this.authService.hasPermission(PermissionAction.EVENT_MANAGE),
        command: () => this.onDelete(event),
      },
    ];
  }

  onToggleStatus(event: EventRecord): void {
    const isActive = event.status === PromotionStatus.ACTIVE;
    this.confirmationService.confirm({
      message: `Are you sure you want to ${isActive ? 'deactivate' : 'activate'} "${event.name}"?`,
      header: isActive ? 'Deactivate Event' : 'Activate Event',
      icon: isActive ? 'pi pi-ban' : 'pi pi-check-circle',
      acceptLabel: 'Yes',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        event.status = isActive ? PromotionStatus.INACTIVE : PromotionStatus.ACTIVE;
        this.messageService.add({
          severity: isActive ? 'warn' : 'success',
          summary: isActive ? 'Event Deactivated' : 'Event Activated',
          detail: `"${event.name}" has been ${isActive ? 'deactivated' : 'activated'}.`,
          life: 4000,
        });
      },
    });
  }

  onDuplicate(event: EventRecord): void {
    this.router.navigate(['/promotions/events/create'], {
      queryParams: { mode: 'duplicate', id: event.id },
    });
  }

  onDelete(event: EventRecord): void {
    this.confirmationService.confirm({
      message: `Permanently delete "${event.name}"? This cannot be undone.`,
      header: 'Delete Event',
      icon: 'pi pi-exclamation-triangle',
      defaultFocus: 'none',
      acceptLabel: 'Yes, Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.eventApi.delete(event.id).subscribe({
          next: () => {
            this.events = this.events.filter(e => e.id !== event.id);
            this.messageService.add({
              severity: 'error',
              summary: 'Event Deleted',
              detail: `"${event.name}" has been deleted.`,
              life: 4000,
            });
            this.cdr.detectChanges();
          },
          error: err => {
            console.error('Error deleting event', err);
            this.messageService.add({
              severity: 'error',
              summary: 'Delete Failed',
              detail: 'Unable to delete event. Please try again.',
              life: 4000,
            });
          },
        });
      },
    });
  }
}
