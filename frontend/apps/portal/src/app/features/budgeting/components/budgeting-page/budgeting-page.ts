import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { CardModule } from 'primeng/card';
import { ButtonModule } from 'primeng/button';
import { TableModule } from 'primeng/table';
import { TabsModule } from 'primeng/tabs';
import { RecordExpenseModal } from '../record-expense-modal/record-expense-modal';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import { AddFundsModal } from '../add-funds-modal/add-funds-modal';
import { ExpenseFilterModal } from '../expense-filter-modal/expense-filter-modal';
import { FundsFilterModal } from '../funds-filter-modal/funds-filter-modal';
import { PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../core/services/auth-service';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

interface KpiCard {
  title: string;
  value: string;
  change: number;
  changeLabel: string;
  prefix?: string;
}

interface ExpenseRow {
  date: string;
  name: string;
  category: string;
  cost: number;
}

interface IncomeRow {
  date: string;
  fundName: string;
  source: string;
  amount: number;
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
    RecordExpenseModal,
    ToastModule,
    AddFundsModal,
    ExpenseFilterModal,
    FundsFilterModal,
  ],
  providers: [MessageService],
  templateUrl: './budgeting-page.html',
  styleUrl: './budgeting-page.scss',
})
export class BudgetingPage implements OnInit {
  private titleService = inject(Title);
  protected authService = inject(AuthService);
  protected readonly brandThemeService = inject(BrandThemeService);

  readonly PermissionAction = PermissionAction;

  ngOnInit(): void {
    this.titleService.setTitle(`Budgeting | ${this.brandThemeService.companyName()}`);
  }

  activeTab = '0';
  showExpenseDialog = false;
  showFundsDialog = false;
  showExpenseFilterDialog = false;
  showFundsFilterDialog = false;
  private messageService = inject(MessageService);

  kpiCards: KpiCard[] = [
    {
      title: 'Total Revenue',
      value: '289,450',
      change: 12.4,
      changeLabel: 'vs previous period',
      prefix: '₱',
    },
    {
      title: 'Total Expenses',
      value: '142.80',
      change: 3.8,
      changeLabel: 'vs previous period',
      prefix: '₱',
    },
    { title: 'Net Income', value: '2,027', change: 8.2, changeLabel: 'vs previous period' },
  ];

  expenses: ExpenseRow[] = [];
  incomes: IncomeRow[] = [];

  onExpenseSubmitted(): void {
    this.messageService.add({
      severity: 'success',
      summary: 'Expense Recorded',
      detail: 'New expense has been successfully saved.',
      life: 4000,
    });
  }

  onFundsSubmitted(): void {
    this.messageService.add({
      severity: 'success',
      summary: 'Funds Added',
      detail: 'New funds have been successfully recorded.',
      life: 4000,
    });
  }
}
