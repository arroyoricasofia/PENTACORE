import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { Title } from '@angular/platform-browser';

export type TimelineStepStatus = 'completed' | 'active' | 'pending';
 
export interface TimelineStep {
  id: string;
  label: string;
  subLabel: string;
  status: TimelineStepStatus;
  icon: string;
}

@Component({
  selector: 'app-returns-timeline-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './returns-timeline-page.html',
  styleUrl: './returns-timeline-page.scss',
})
export class ReturnsTimelinePage implements OnInit {
  private titleService = inject(Title);

  ngOnInit() {
    this.titleService.setTitle('Return Timeline');
  }

  steps: TimelineStep[] = [
    { id: 's1', label: 'Request Submitted',           subLabel: 'January 1, 2026', status: 'completed', icon: 'pi pi-check-circle' },
    { id: 's2', label: 'Under Review',                subLabel: 'Ongoing',          status: 'active',    icon: 'pi pi-clock' },
    { id: 's3', label: 'Request Approval',            subLabel: 'Pending',          status: 'pending',   icon: 'pi pi-check' },
    { id: 's4', label: 'Return Items at Warehouse A', subLabel: 'Pending',          status: 'pending',   icon: 'pi pi-replay' },
    { id: 's5', label: 'Items Received and Verified', subLabel: 'Pending',          status: 'pending',   icon: 'pi pi-check' },
    { id: 's6', label: 'Refund Processed',            subLabel: 'Pending',          status: 'pending',   icon: 'pi pi-refresh' },
    { id: 's7', label: 'Item Refunded',               subLabel: 'Pending',          status: 'pending',   icon: 'pi pi-check' },
  ];
}
