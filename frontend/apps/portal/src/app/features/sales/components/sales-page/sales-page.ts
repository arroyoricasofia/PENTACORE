import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject, signal } from '@angular/core';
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
import { ChartModule } from 'primeng/chart';
import { SalesApiService } from '../../services/sales-api';
import { ProductPerformance, SalesSummary, StockoutRisk } from '@pentacore/models';
import { finalize } from 'rxjs';

interface KpiCard {
  title: string;
  value: string;
  change: number;
  changeLabel: string;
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
    ChartModule,
  ],
  templateUrl: './sales-page.html',
  styleUrl: './sales-page.scss',
})
export class SalesPage implements OnInit {
  private titleService = inject(Title);
  private salesApi = inject(SalesApiService);

  isLoading = signal(false);
  showComparison = false;
  activeTab: ActiveTab = 'top20';

  kpiCards = signal<KpiCard[]>([]);
  products = signal<ProductPerformance[]>([]);
  stockoutRisks = signal<StockoutRisk[]>([]);
  
  revenueChartData: any;
  revenueChartOptions: any;

  currentPage = 0;
  rowsPerPage = 8;
  totalRecords = 0;

  tabs: Tab[] = [
    { label: 'Top 20', value: 'top20' },
    { label: 'Bottom 20', value: 'bottom20' },
    { label: 'CM Ratio', value: 'cmratio' },
    { label: 'GMROI', value: 'gmroi' },
  ];

  ngOnInit(): void {
    this.titleService.setTitle('Sales | Pentacore');
    this.loadDashboardData();
    this.initChartOptions();
  }

  loadDashboardData(): void {
    this.isLoading.set(true);
    this.salesApi.getSales({ limit: 20 })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((data) => {
        this.updateKpiCards(data.summary);
        this.products.set(data.productPerformance);
        this.totalRecords = data.productPerformance.length;
        this.stockoutRisks.set(data.stockoutRisk);
        this.updateRevenueChart(data.timeSeries);
      });
  }

  updateKpiCards(summary: SalesSummary): void {
    this.kpiCards.set([
      { title: 'Total Revenue', value: `₱${summary.totalSales.toLocaleString()}`, change: 0, changeLabel: 'current period' },
      { title: 'Avg Order Value', value: `₱${summary.averageOrderValue.toFixed(2)}`, change: 0, changeLabel: 'current period' },
      { title: 'Total Orders', value: summary.orderCount.toString(), change: 0, changeLabel: 'current period' },
      { title: 'Conversion %', value: `${summary.conversionRate.toFixed(1)}%`, change: 0, changeLabel: 'current period' },
    ]);
  }

  updateRevenueChart(timeSeries: any[]): void {
    this.revenueChartData = {
      labels: timeSeries.map(t => t.date),
      datasets: [
        {
          label: 'Revenue',
          data: timeSeries.map(t => t.revenue),
          fill: false,
          borderColor: '#42A5F5',
          tension: 0.4
        }
      ]
    };
  }

  initChartOptions(): void {
    this.revenueChartOptions = {
      plugins: {
        legend: { display: false }
      },
      scales: {
        x: { grid: { display: false } },
        y: { grid: { strokeDashArray: '5, 5' } }
      },
      maintainAspectRatio: false
    };
  }

  setActiveTab(tab: Tab): void {
    this.activeTab = tab.value;
    // In a real app, we might re-sort the 'products' signal based on the tab
    const sorted = [...this.products()];
    if (tab.value === 'bottom20') {
      sorted.reverse();
    } else if (tab.value === 'cmratio') {
      sorted.sort((a, b) => parseFloat(b.cmRatio) - parseFloat(a.cmRatio));
    } else if (tab.value === 'gmroi') {
      sorted.sort((a, b) => b.gmroi - a.gmroi);
    }
    this.products.set(sorted);
  }

  onPageChange(event: PaginatorState): void {
    this.currentPage = event.page ?? 0;
  }
}
