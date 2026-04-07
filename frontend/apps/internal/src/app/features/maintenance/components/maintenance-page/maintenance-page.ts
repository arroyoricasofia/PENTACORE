import { Component, inject, OnInit } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';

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

  systems: SystemStatus[] = [
    {
      id: 'ecommerce',
      name: 'PENTACORE E-Commerce Shop',
      isUnderMaintenance: true,
    },
    {
      id: 'erp',
      name: 'PENTACORE ERP System',
      isUnderMaintenance: false,
    },
  ];

  ngOnInit(): void {
    this.title.setTitle('Maintenance │ Pentacore');
  }

  toggleMaintenance(system: SystemStatus) {
    system.isUnderMaintenance = !system.isUnderMaintenance;
  }
}
