import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ConfirmationService, MessageService, MenuItem } from 'primeng/api';
import { MenuModule } from 'primeng/menu';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';

interface EventRecord {
  id: string;
  name: string;
  promotionPeriod: string;
  actualEventPeriod: string;
  coupons: number;
  status: 'Active' | 'Inactive' | 'Scheduled' | 'Ended';
}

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
  ],
  providers: [ConfirmationService, MessageService],
  templateUrl: './events-upcoming-page.html',
  styleUrl: './events-upcoming-page.scss',
})
export class EventsUpcomingPage implements OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Upcoming Events | Pentacore');
  }

  private router = inject(Router);
  private confirmationService = inject(ConfirmationService);
  private messageService = inject(MessageService);

  events: EventRecord[] = [
    {
      id: 'EVT-001',
      name: 'Summer Marine Sale 2025',
      promotionPeriod: '2025-01-01 to 2025-01-31',
      actualEventPeriod: '2025-01-10 to 2025-01-25',
      coupons: 3,
      status: 'Scheduled',
    },
    {
      id: 'EVT-002',
      name: 'New Year Sale',
      promotionPeriod: '2025-01-01 to 2025-01-31',
      actualEventPeriod: '2025-01-01 to 2025-01-31',
      coupons: 2,
      status: 'Scheduled',
    },
  ];

  onViewEvent(event: EventRecord): void {
    this.router.navigate(['/promotions/events', event.id], {
      queryParams: {
        status: event.status,
        name: event.name,
        promotionPeriod: event.promotionPeriod,
        actualEventPeriod: event.actualEventPeriod,
      },
    });
  }

  buildActionItems(event: EventRecord): MenuItem[] {
    const isEnded = event.status === 'Ended';
    return [
      {
        label: 'Edit Event',
        icon: 'pi pi-pencil',
        command: () =>
          this.router.navigate(['/promotions/events/create'], {
            queryParams: { mode: 'edit', id: event.id },
          }),
      },
      {
        label: 'Duplicate',
        icon: 'pi pi-copy',
        command: () => this.onDuplicate(event),
      },
      ...(!isEnded
        ? [
            {
              label: event.status === 'Active' ? 'Deactivate' : 'Activate',
              icon: event.status === 'Active' ? 'pi pi-ban' : 'pi pi-check-circle',
              command: () => this.onToggleStatus(event),
            },
          ]
        : []),
      {
        label: 'Delete',
        icon: 'pi pi-trash',
        styleClass: 'menu-danger',
        command: () => this.onDelete(event),
      },
    ];
  }

  onToggleStatus(event: EventRecord): void {
    const isActive = event.status === 'Active';
    this.confirmationService.confirm({
      message: `Are you sure you want to ${isActive ? 'deactivate' : 'activate'} "${event.name}"?`,
      header: isActive ? 'Deactivate Event' : 'Activate Event',
      icon: isActive ? 'pi pi-ban' : 'pi pi-check-circle',
      acceptLabel: 'Yes',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        event.status = isActive ? 'Inactive' : 'Active';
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
      acceptLabel: 'Yes, Delete',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: 'p-button-danger',
      rejectButtonStyleClass: 'p-button-secondary p-button-outlined',
      accept: () => {
        this.events = this.events.filter(e => e.id !== event.id);
        this.messageService.add({
          severity: 'error',
          summary: 'Event Deleted',
          detail: `"${event.name}" has been deleted.`,
          life: 4000,
        });
      },
    });
  }
}
