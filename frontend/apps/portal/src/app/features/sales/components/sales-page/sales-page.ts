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
import { SalesSummary, SalesTimeSeries, ProductPerformance, StockoutRisk, PermissionAction } from '@pentacore/models';
import { ChartData, ChartOptions } from 'chart.js';
import { finalize } from 'rxjs';
import { AuthService } from '../../../../core/services/auth-service';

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
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  isLoading = signal(false);
  showComparison = false;
  activeTab: ActiveTab = 'top20';

  kpiCards = signal<KpiCard[]>([]);
  products = signal<ProductPerformance[]>([]);
  stockoutRisks = signal<StockoutRisk[]>([]);
  
  revenueChartData: ChartData | undefined;
  revenueChartOptions: ChartOptions | undefined;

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
    this.salesApi.getSales({ 
      fromDate: new Date(new Date().setDate(new Date().getDate() - 30)),
      toDate: new Date(),
      groupBy: 'day',
      limit: 20 
    })
      .pipe(finalize(() => this.isLoading.set(false)))
      .subscribe((data) => {
        this.updateKpiCards(data.summary);
        this.products.set([]);
        this.totalRecords = 0;
        this.stockoutRisks.set(data.stockoutRisk);
        this.updateRevenueChart(data.timeSeries);
      });
  }

  updateKpiCards(summary: SalesSummary): void {
    this.kpiCards.set([
      { title: 'Total Revenue', value: `₱${summary.totalSales.toLocaleString()}`, change: 0, changeLabel: 'current period' },
      { title: 'Avg Order Value', value: `₱${summary.averageOrderValue.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`, change: 0, changeLabel: 'current period' },
      { title: 'Total Orders', value: summary.orderCount.toLocaleString(), change: 0, changeLabel: 'current period' },
      { title: 'Conversion %', value: `${summary.conversionRate.toFixed(1)}%`, change: 0, changeLabel: 'current period' },
    ]);
  }

  updateRevenueChart(timeSeries: SalesTimeSeries[]): void {
    this.revenueChartData = {
      labels: timeSeries.map(t => t.date),
      datasets: [
        {
          label: 'Revenue',
          data: timeSeries.map(t => t.revenue),
          fill: true,
          borderColor: '#3B82F6',
          backgroundColor: 'rgba(59, 130, 246, 0.1)',
          tension: 0.4,
          pointRadius: 4,
          pointHoverRadius: 6,
        }
      ]
    };
  }

  initChartOptions(): void {
    this.revenueChartOptions = {
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (context: { dataset: { label?: string }; parsed: { y: number | null } }) => {
              let label = context.dataset.label || '';
              if (label) label += ': ';
              if (context.parsed.y !== null) {
                label += new Intl.NumberFormat('en-PH', { style: 'currency', currency: 'PHP' }).format(context.parsed.y);
              }
              return label;
            }
          }
        }
      },
      scales: {
        x: { 
          grid: { display: false },
          ticks: { color: '#64748b' }
        },
        y: { 
          grid: { 
            color: '#f1f5f9'
          },
          border: {
            display: false
          },
          ticks: { 
            color: '#64748b',
            callback: (value: string | number) => {
              return new Intl.NumberFormat('en-PH', { 
                style: 'currency', 
                currency: 'PHP',
                maximumSignificantDigits: 3 
              }).format(Number(value));
            }
          }
        }
      },
      maintainAspectRatio: false,
      responsive: true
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
