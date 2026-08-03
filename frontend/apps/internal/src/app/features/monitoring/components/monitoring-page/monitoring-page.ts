import { Component, inject, OnInit } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-monitoring-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './monitoring-page.html',
  styleUrl: './monitoring-page.scss',
})
export class MonitoringPage implements OnInit {
  private title = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  public metrics = {
    cpu: '50%',
    ram: '10.4 GB',
    storage: '445 GB',
    db: '3.2 GB',
    uptime: '54 days 10 hours',
    users: 4,
  };

  ngOnInit(): void {
    this.title.setTitle(`Monitoring │ ${this.brandThemeService.companyName()}`);
  }
}
