import { Component } from '@angular/core';
import { BudgetingPage } from '../budgeting-page/budgeting-page';

@Component({
  selector: 'app-budgeting-layout',
  imports: [BudgetingPage],
  templateUrl: './budgeting-layout.html',
  styleUrl: './budgeting-layout.scss',
})
export class BudgetingLayout {}
