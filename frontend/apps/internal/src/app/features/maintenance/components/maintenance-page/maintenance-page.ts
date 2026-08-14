import { Component, inject, OnInit } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

interface SystemStatus {
  id: string;
  name: string;
  isUnderMaintenance: boolean;
}

@Component({
  selector: 'app-maintenance-page',
  standalone: true,
  imports: [CommonModule, ButtonModule],
  templateUrl: './maintenance-page.html',
  styleUrl: './maintenance-page.scss',
})
export class MaintenancePage implements OnInit {
  private title = inject(Title);
  private readonly brandThemeService = inject(BrandThemeService);

  systems: SystemStatus[] = [
    {
      id: 'ecommerce',
      name: `${this.brandThemeService.companyName() } E-Commerce Shop`,
      isUnderMaintenance: true,
    },
    {
      id: 'erp',
      name: `${this.brandThemeService.companyName() } ERP System`,
      isUnderMaintenance: false,
    },
  ];

  ngOnInit(): void {
    this.title.setTitle(`Maintenance │ ${this.brandThemeService.companyName()}`);
  }

  toggleMaintenance(system: SystemStatus) {
    system.isUnderMaintenance = !system.isUnderMaintenance;
  }
}
