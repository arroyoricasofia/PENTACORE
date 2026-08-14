import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

export interface CallRecord {
  id: string;
  name: string;
  iconClass: string;
  colorClass: 'bg-green' | 'bg-blue' | 'bg-grey' | 'bg-red';
  rotateIcon?: boolean;
}

@Component({
  selector: 'app-calls-page',
  standalone: true,
  imports: [CommonModule, ButtonModule],
  templateUrl: './calls-page.html',
  styleUrl: './calls-page.scss',
})
export class CallsPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  isOverlayActive = false;
  activeCallName = 'Juan Dela Cruz';
  activeCallDuration = '00:00';

  incomingCalls: CallRecord[] = [];
  recentCalls: CallRecord[] = [];

  ngOnInit() {
    this.titleService.setTitle(`Calls | ${this.brandThemeService.companyName()}`);
    this.loadPlaceholderData();
  }

  private loadPlaceholderData() {
    this.incomingCalls = [
      { id: '1', name: 'Placeholder Contact 1', iconClass: 'pi-phone', colorClass: 'bg-green' },
      { id: '2', name: 'Placeholder Contact 2', iconClass: 'pi-phone', colorClass: 'bg-blue' },
    ];

    this.recentCalls = [
      {
        id: '3',
        name: 'Placeholder Contact 3',
        iconClass: 'pi-phone',
        colorClass: 'bg-grey',
        rotateIcon: true,
      },
      {
        id: '4',
        name: 'Placeholder Contact 4',
        iconClass: 'pi-phone',
        colorClass: 'bg-red',
        rotateIcon: true,
      },
    ];
  }

  handleAction(actionName: string) {
    alert(`Action Triggered: ${actionName}`);
  }

  toggleOverlay(callerName?: string) {
    if (callerName) {
      this.activeCallName = callerName;
    }
    this.isOverlayActive = !this.isOverlayActive;
  }
}
