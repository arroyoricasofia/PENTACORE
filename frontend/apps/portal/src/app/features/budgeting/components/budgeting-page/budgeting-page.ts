import { Title } from '@angular/platform-browser';
import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TabsModule } from 'primeng/tabs';
import { ToastModule } from 'primeng/toast';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { TagModule } from 'primeng/tag';
import { DatePickerModule } from 'primeng/datepicker';
import { SelectModule } from 'primeng/select';
import { ConfirmationService, MessageService } from 'primeng/api';
import { RecordExpenseModal, ExpenseForm } from '../record-expense-modal/record-expense-modal';
import { AddFundsModal, AddFundsPayload } from '../add-funds-modal/add-funds-modal';
import { ExpenseFilterModal, ExpenseFilterValues } from '../expense-filter-modal/expense-filter-modal';
import { FundsFilterModal, FundsFilterValues } from '../funds-filter-modal/funds-filter-modal';
import { BudgetingApiService } from '../../services/budgeting-api';
import {
  Budgeting,
  BudgetingCategory,
  BudgetingType,
  BudgetingValueType,
  PermissionAction,
} from '@pentacore/models';
import { BudgetingRequest } from '@pentacore/validators';
import { AuthService } from '../../../../core/services/auth-service';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

interface KpiCard {
  title: string;
  value: string;
  change: number;
  changeLabel: string;
  prefix?: string;
}

@Component({
  selector: 'app-budgeting-page',
  imports: [
    CommonModule,
    FormsModule,
    CardModule,
    ButtonModule,
    TableModule,
    TabsModule,
    ToastModule,
    ConfirmDialogModule,
    TagModule,
    DatePickerModule,
    SelectModule,
    RecordExpenseModal,
    AddFundsModal,
    ExpenseFilterModal,
    FundsFilterModal,
  ],
  providers: [MessageService, ConfirmationService],
  templateUrl: './budgeting-page.html',
  styleUrl: './budgeting-page.scss',
})
export class BudgetingPage implements OnInit {
  private titleService = inject(Title);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);
  private budgetingApi = inject(BudgetingApiService);
  private cdr = inject(ChangeDetectorRef);
  protected authService = inject(AuthService);
  protected readonly brandThemeService = inject(BrandThemeService);

  readonly PermissionAction = PermissionAction;
  readonly Math = Math;

  activeTab = '0';
  showExpenseDialog = false;
  showFundsDialog = false;
  showExpenseFilterDialog = false;
  showFundsFilterDialog = false;

  loadingExpenses = false;
  loadingIncomes = false;
  totalExpensesCount = 0;
  totalIncomesCount = 0;
  expensesPage = 1;
  incomesPage = 1;
  pageSize = 10;

  expensesFilters: { categories?: BudgetingCategory[]; date?: { from?: Date; to?: Date } } = {};
  incomesFilters: { date?: { from?: Date; to?: Date } } = {};

  timeRangePresets: {
    key: 'mtd' | '30days' | '90days' | 'year' | 'all' | 'custom';
    label: string;
  }[] = [
    { key: 'mtd', label: 'Month to Date' },
    { key: '30days', label: 'Last 30 Days' },
    { key: '90days', label: 'Last 90 Days' },
    { key: 'year', label: 'This Year' },
    { key: 'all', label: 'All Time' },
    { key: 'custom', label: 'Custom Range' },
  ];
  selectedPreset: 'mtd' | '30days' | '90days' | 'year' | 'all' | 'custom' = 'mtd';
  dateRange: (Date | null)[] | null = null;
  maxDate = new Date();

  private getMtdRange(): [Date, Date] {
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
    return [startOfMonth, now];
  }

  kpiCards: KpiCard[] = [
    {
      title: 'Total Revenue',
      value: '0.00',
      change: 0,
      changeLabel: '₱0.00 Sales · ₱0.00 Other Funds',
      prefix: '₱',
    },
    {
      title: 'Total Expenses',
      value: '0.00',
      change: 0,
      changeLabel: 'Procurement & Operations',
      prefix: '₱',
    },
    {
      title: 'Net Income',
      value: '0.00',
      change: 0,
      changeLabel: 'Net Surplus',
      prefix: '₱',
    },
  ];

  expenses: Budgeting[] = [];
  incomes: Budgeting[] = [];

  ngOnInit(): void {
    this.titleService.setTitle(`Budgeting | ${this.brandThemeService.companyName()}`);
    this.selectedPreset = 'mtd';
    this.dateRange = this.getMtdRange();
    this.loadSummary();
    this.loadExpenses(1);
    this.loadIncomes(1);
  }

  onTabChange(tab?: string | number): void {
    if (tab === undefined || tab === null) return;
    this.activeTab = String(tab);
    if (this.activeTab === '0') {
      this.loadExpenses(this.expensesPage);
    } else if (this.activeTab === '1') {
      this.loadIncomes(this.incomesPage);
    }
    this.cdr.detectChanges();
  }

  onPresetChange(key: 'mtd' | '30days' | '90days' | 'year' | 'all' | 'custom'): void {
    this.selectedPreset = key;
    const now = new Date();

    if (key === 'mtd') {
      this.dateRange = this.getMtdRange();
    } else if (key === '30days') {
      const past = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      this.dateRange = [past, now];
    } else if (key === '90days') {
      const past = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      this.dateRange = [past, now];
    } else if (key === 'year') {
      const startOfYear = new Date(now.getFullYear(), 0, 1, 0, 0, 0, 0);
      this.dateRange = [startOfYear, now];
    } else if (key === 'all') {
      this.dateRange = null;
    }

    this.loadSummary();
    this.cdr.detectChanges();
  }

  onCustomDateRangeChange(range: (Date | null)[] | null): void {
    this.dateRange = range;

    if (!range || range.length === 0 || (!range[0] && !range[1])) {
      // Cleared -> Reset to MTD default
      this.selectedPreset = 'mtd';
      this.dateRange = this.getMtdRange();
      this.loadSummary();
      this.cdr.detectChanges();
      return;
    }

    // Only trigger when both start and end date are selected
    if (range[0] && range[1]) {
      const [mtdStart, mtdEnd] = this.getMtdRange();
      if (this.isSameDay(range[0], mtdStart) && this.isSameDay(range[1], mtdEnd)) {
        this.selectedPreset = 'mtd';
      } else {
        this.selectedPreset = 'custom';
      }
      this.loadSummary();
      this.cdr.detectChanges();
    }
  }

  private isSameDay(d1: Date | null | undefined, d2: Date | null | undefined): boolean {
    if (!d1 || !d2) return false;
    return (
      d1.getFullYear() === d2.getFullYear() &&
      d1.getMonth() === d2.getMonth() &&
      d1.getDate() === d2.getDate()
    );
  }

  private getDateRangeParam(): { fromDate?: string; toDate?: string } | undefined {
    if (!this.dateRange || !this.dateRange[0]) {
      return undefined;
    }

    const fromDateObj = this.dateRange[0];
    const toDateObj = this.dateRange[1] ?? this.dateRange[0];

    const from = new Date(
      fromDateObj.getFullYear(),
      fromDateObj.getMonth(),
      fromDateObj.getDate(),
      0,
      0,
      0,
      0
    );
    const to = new Date(
      toDateObj.getFullYear(),
      toDateObj.getMonth(),
      toDateObj.getDate(),
      23,
      59,
      59,
      999
    );

    return {
      fromDate: from.toISOString(),
      toDate: to.toISOString(),
    };
  }

  loadSummary(): void {
    const range = this.getDateRangeParam();
    this.budgetingApi.getSummary(range).subscribe({
      next: (summary) => {
        this.kpiCards = [
          {
            title: 'Total Revenue',
            value: summary.totalRevenue.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            }),
            change: 0,
            changeLabel: `₱${(summary.salesRevenue ?? 0).toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })} Sales · ₱${(summary.otherIncome ?? 0).toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })} Other Funds`,
            prefix: '₱',
          },
          {
            title: 'Total Expenses',
            value: summary.totalExpenses.toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            }),
            change: 0,
            changeLabel: 'Procurement & Operations',
            prefix: '₱',
          },
          {
            title: 'Net Income',
            value: Math.abs(summary.netIncome).toLocaleString('en-US', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            }),
            change: summary.netIncome >= 0 ? 1 : -1,
            changeLabel: summary.netIncome >= 0 ? 'Net Surplus' : 'Net Deficit',
            prefix: summary.netIncome < 0 ? '-₱' : '₱',
          },
        ];
        this.cdr.detectChanges();
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load budgeting summary.',
          life: 4000,
        });
        this.cdr.detectChanges();
      },
    });
  }

  loadExpenses(page = 1): void {
    this.loadingExpenses = true;
    this.expensesPage = page;

    this.budgetingApi
      .getAll({
        page,
        type: BudgetingType.EXPENSE,
        categories: this.expensesFilters.categories,
        date: this.expensesFilters.date,
      })
      .subscribe({
        next: (res) => {
          this.expenses = [...res.data];
          this.totalExpensesCount = res.meta.total;
          this.loadingExpenses = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.loadingExpenses = false;
          this.cdr.markForCheck();
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to load expenses list.',
            life: 4000,
          });
        },
      });
  }

  loadIncomes(page = 1): void {
    this.loadingIncomes = true;
    this.incomesPage = page;

    this.budgetingApi
      .getAll({
        page,
        type: BudgetingType.INCOME,
        date: this.incomesFilters.date,
      })
      .subscribe({
        next: (res) => {
          this.incomes = [...res.data];
          this.totalIncomesCount = res.meta.total;
          this.loadingIncomes = false;
          this.cdr.markForCheck();
        },
        error: () => {
          this.loadingIncomes = false;
          this.cdr.markForCheck();
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to load income list.',
            life: 4000,
          });
        },
      });
  }

  onExpensesPageChange(event: TableLazyLoadEvent): void {
    const rows = event.rows || this.pageSize;
    const page = Math.floor((event.first || 0) / rows) + 1;
    this.pageSize = rows;
    this.loadExpenses(page);
  }

  onIncomesPageChange(event: TableLazyLoadEvent): void {
    const rows = event.rows || this.pageSize;
    const page = Math.floor((event.first || 0) / rows) + 1;
    this.pageSize = rows;
    this.loadIncomes(page);
  }

  onExpenseSubmitted(form: ExpenseForm): void {
    const payload: BudgetingRequest = {
      name: form.name,
      type: BudgetingType.EXPENSE,
      category: form.category,
      valueType: BudgetingValueType.FIXED,
      amount: -Math.abs(form.cost),
      description: form.description || null,
    };

    this.budgetingApi.create(payload).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Expense Recorded',
          detail: `Expense "${form.name}" has been recorded.`,
          life: 4000,
        });
        this.loadExpenses(1);
        this.loadSummary();
      },
      error: (err) => {
        this.cdr.detectChanges();
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Failed to record expense.',
          life: 4000,
        });
      },
    });
  }

  onFundsSubmitted(form: AddFundsPayload): void {
    const payload: BudgetingRequest = {
      name: form.fundName,
      type: BudgetingType.INCOME,
      category: form.category || BudgetingCategory.SALES,
      valueType: BudgetingValueType.FIXED,
      amount: Math.abs(form.amount || 0),
      description: form.source || null,
    };

    this.budgetingApi.create(payload).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Funds Added',
          detail: `Fund "${form.fundName}" has been recorded.`,
          life: 4000,
        });
        this.loadIncomes(1);
        this.loadSummary();
      },
      error: (err) => {
        this.cdr.detectChanges();
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Failed to record funds.',
          life: 4000,
        });
      },
    });
  }

  onExpenseFilterApplied(filters: ExpenseFilterValues): void {
    this.expensesFilters = {
      categories: filters.category ? [filters.category] : undefined,
      date:
        filters.startDate && filters.endDate
          ? { from: filters.startDate, to: filters.endDate }
          : undefined,
    };
    this.loadExpenses(1);
  }

  onFundsFilterApplied(filters: FundsFilterValues): void {
    this.incomesFilters = {
      date:
        filters.startDate && filters.endDate
          ? { from: filters.startDate, to: filters.endDate }
          : undefined,
    };
    this.loadIncomes(1);
  }

  confirmDelete(row: Budgeting): void {
    this.confirmationService.confirm({
      message: `Are you sure you want to delete "${row.name}"? This action cannot be undone.`,
      header: 'Delete Budgeting Record',
      icon: 'pi pi-exclamation-triangle',
      acceptButtonStyleClass: 'p-button-danger',
      accept: () => {
        this.budgetingApi.delete(row.id).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Deleted',
              detail: 'Record deleted successfully.',
              life: 4000,
            });
            this.loadExpenses(this.expensesPage);
            this.loadIncomes(this.incomesPage);
            this.loadSummary();
          },
          error: (err) => {
            this.cdr.detectChanges();
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: err?.error?.message || 'Failed to delete record.',
              life: 4000,
            });
          },
        });
      },
    });
  }

  formatCategory(category: string): string {
    if (!category) return '';
    return category
      .split(' ')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
      .join(' ');
  }

  getCategorySeverity(category: string): 'success' | 'info' | 'warn' | 'danger' | 'secondary' {
    switch (category) {
      case BudgetingCategory.PURCHASE_ORDER:
        return 'info';
      case BudgetingCategory.SALES:
        return 'success';
      case BudgetingCategory.SALARY:
        return 'warn';
      case BudgetingCategory.BILLS:
        return 'danger';
      case BudgetingCategory.ADJUSTMENT:
        return 'secondary';
      default:
        return 'secondary';
    }
  }
}
