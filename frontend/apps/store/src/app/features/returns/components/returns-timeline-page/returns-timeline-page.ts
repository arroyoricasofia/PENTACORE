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

import { ReturnsContainerPage } from '../returns-container-page/returns-container-page';
import { RefundRequestStatus } from '@pentacore/models';

@Component({
  selector: 'app-returns-timeline-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './returns-timeline-page.html',
  styleUrl: './returns-timeline-page.scss',
})
export class ReturnsTimelinePage implements OnInit {
  private titleService = inject(Title);
  private parent = inject(ReturnsContainerPage);
  
  refundRequest = this.parent.refundRequest;

  ngOnInit() {
    this.titleService.setTitle('Return Timeline');
  }

  get steps(): TimelineStep[] {
    const req = this.refundRequest();
    if (!req) return [];

    const steps: TimelineStep[] = [
      { 
        id: 's1', 
        label: 'Request Submitted', 
        subLabel: new Date(req.createdAt).toLocaleDateString(), 
        status: 'completed', 
        icon: 'pi pi-check-circle' 
      },
      { 
        id: 's2', 
        label: 'Under Review', 
        subLabel: req.status === RefundRequestStatus.PENDING ? 'Ongoing' : 'Completed', 
        status: req.status === RefundRequestStatus.PENDING ? 'active' : 'completed', 
        icon: 'pi pi-clock' 
      },
    ];

    if (req.status === RefundRequestStatus.REJECTED) {
      steps.push({ 
        id: 's3-rejected', 
        label: 'Refund Rejected', 
        subLabel: 'Request has been rejected by staff', 
        status: 'active', 
        icon: 'pi pi-times-circle' 
      });
    } else {
      steps.push({ 
        id: 's3-approval', 
        label: 'Request Approval', 
        subLabel: req.status === RefundRequestStatus.APPROVED ? 'Approved' : 'Pending', 
        status: req.status === RefundRequestStatus.UNDER_REVIEW ? 'active' : (req.status === RefundRequestStatus.PENDING ? 'pending' : 'completed'), 
        icon: 'pi pi-check' 
      });

      if (req.status === RefundRequestStatus.APPROVED || req.status === RefundRequestStatus.COMPLETED) {
         steps.push({ id: 's4', label: 'Items Received', subLabel: 'Verified at Warehouse', status: req.status === RefundRequestStatus.APPROVED ? 'active' : 'completed', icon: 'pi pi-box' });
         steps.push({ id: 's5', label: 'Refund Processed', subLabel: req.status === RefundRequestStatus.COMPLETED ? 'Credited' : 'Pending', status: req.status === RefundRequestStatus.COMPLETED ? 'completed' : 'pending', icon: 'pi pi-money-bill' });
      }
    }

    return steps;
  }
}
