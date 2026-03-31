import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ToggleButtonModule } from 'primeng/togglebutton';
import { PaginatorModule, PaginatorState } from 'primeng/paginator';
import { ToggleSwitchModule } from 'primeng/toggleswitch';
import { FormsModule } from '@angular/forms';
import { TooltipModule } from 'primeng/tooltip';

interface KpiCard {
  title: string;
  value: string;
  change: number;
  changeLabel: string;
}

interface ProductRow {
  rank: number;
  sku: string;
  productName: string;
  cmRatio: string;
  gmroi: number;
}

type ActiveTab = 'top20' | 'bottom20' | 'cmratio' | 'gmroi' | 'combined';

interface Tab {
  label: string;
  value: ActiveTab;
}

@Component({
  selector: 'app-sales-page',
  imports: [
    CommonModule,
    FormsModule,
    CardModule,
    ButtonModule,
    TableModule,
    TagModule,
    ToggleButtonModule,
    PaginatorModule,
    ToggleSwitchModule,
    TooltipModule,
  ],
  templateUrl: './sales-page.html',
  styleUrl: './sales-page.scss',
})
export class SalesPage implements OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Sales | Pentacore');
  }

  showComparison = false;
  activeTab: ActiveTab = 'top20';

  kpiCards: KpiCard[] = [
    { title: 'Total Revenue', value: '₱289,450', change: -12.4, changeLabel: 'vs previous period' },
    { title: 'Avg Order Value', value: '₱142.80', change: -3.8, changeLabel: 'vs previous period' },
    { title: 'Total Orders', value: '2,027', change: -8.2, changeLabel: 'vs previous period' },
    { title: 'Conversion %', value: '3.2%', change: -0.4, changeLabel: 'vs previous period' },
  ];

  products: ProductRow[] = [
    { rank: 1, sku: 'PLY-12MM-MR', productName: '12mm Marine Plywood', cmRatio: '38%', gmroi: 4.6 },
    {
      rank: 2,
      sku: 'PLY-9MM-STD',
      productName: '9mm Standard Plywood',
      cmRatio: '34%',
      gmroi: 4.1,
    },
    {
      rank: 3,
      sku: 'PLY-18MM-PREM',
      productName: '18mm Premium Plywood',
      cmRatio: '36%',
      gmroi: 3.9,
    },
    {
      rank: 4,
      sku: 'PLY-3MM-DEC',
      productName: '3mm Decorative Sheet',
      cmRatio: '23%',
      gmroi: 4.5,
    },
    { rank: 5, sku: 'PLY-OSB-T', productName: 'OSB Sheathing Panel', cmRatio: '28%', gmroi: 2.7 },
    {
      rank: 6,
      sku: 'PLY-TRIM-25PK',
      productName: '25-Pack of Trim Boards',
      cmRatio: '31%',
      gmroi: 2.6,
    },
    {
      rank: 7,
      sku: 'PLY-25MM-HVY',
      productName: '25mm Heavy Duty Board',
      cmRatio: '40%',
      gmroi: 2.1,
    },
    {
      rank: 8,
      sku: 'PLY-ODD-OFF',
      productName: 'Odd Size Plywood Offcuts',
      cmRatio: '20%',
      gmroi: 1.1,
    },
  ];

  currentPage = 0;
  rowsPerPage = 8;
  totalRecords = 24;

  tabs: Tab[] = [
    { label: 'Top 20', value: 'top20' },
    { label: 'Bottom 20', value: 'bottom20' },
    { label: 'CM Ratio', value: 'cmratio' },
    { label: 'GMROI', value: 'gmroi' },
    { label: 'Combined', value: 'combined' },
  ];

  setActiveTab(tab: Tab): void {
    this.activeTab = tab.value;
  }

  onPageChange(event: PaginatorState): void {
    this.currentPage = event.page ?? 0;
  }
}
