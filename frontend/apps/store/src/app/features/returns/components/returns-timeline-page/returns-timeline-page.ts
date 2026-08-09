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
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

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
  protected brandThemeService = inject(BrandThemeService);

  refundRequest = this.parent.refundRequest;

  ngOnInit() {
    this.titleService.setTitle(`Return Timeline | ${this.brandThemeService.companyName()}`);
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
        icon: 'pi pi-file-edit',
      },
      {
        id: 's2',
        label: 'Awaiting Review',
        subLabel:
          req.status === RefundRequestStatus.PENDING ? 'Waiting for assignment' : 'Staff assigned',
        status: req.status === RefundRequestStatus.PENDING ? 'active' : 'completed',
        icon: 'pi pi-clock',
      },
      {
        id: 's3',
        label: 'Review in Progress',
        subLabel:
          req.status === RefundRequestStatus.UNDER_REVIEW
            ? 'Staff is currently evaluating'
            : req.status === RefundRequestStatus.PENDING
              ? 'Pending'
              : 'Completed',
        status:
          req.status === RefundRequestStatus.UNDER_REVIEW
            ? 'active'
            : req.status === RefundRequestStatus.PENDING
              ? 'pending'
              : 'completed',
        icon: 'pi pi-search',
      },
    ];

    if (req.status === RefundRequestStatus.REJECTED) {
      steps.push({
        id: 's4-rejected',
        label: 'Request Rejected',
        subLabel: 'Request was not approved',
        status: 'active',
        icon: 'pi pi-times-circle',
      });
    } else {
      const isApproved =
        req.status === RefundRequestStatus.APPROVED || req.status === RefundRequestStatus.COMPLETED;
      steps.push({
        id: 's4-approved',
        label: 'Refund Approved',
        subLabel: isApproved ? 'Verification success' : 'Pending decision',
        status:
          req.status === RefundRequestStatus.APPROVED
            ? 'active'
            : isApproved
              ? 'completed'
              : 'pending',
        icon: 'pi pi-check-circle',
      });

      if (isApproved) {
        steps.push({
          id: 's5',
          label: 'Refund Completed',
          subLabel:
            req.status === RefundRequestStatus.COMPLETED
              ? 'Funds issued successfully'
              : 'Processing final payment',
          status: req.status === RefundRequestStatus.COMPLETED ? 'completed' : 'pending',
          icon: 'pi pi-verified',
        });
      }
    }

    return steps;
  }
}
