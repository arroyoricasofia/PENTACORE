import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-monitoring-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './monitoring-page.html',
  styleUrl: './monitoring-page.scss',
})
export class MonitoringPage {
  // Metric data could be fetched from an API in a real application
  public metrics = {
    cpu: '50%',
    ram: '10.4 GB',
    storage: '445 GB',
    db: '3.2 GB',
    uptime: '54 days 10 hours',
    users: 4,
  };
}
