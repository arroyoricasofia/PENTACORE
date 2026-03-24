import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';
import { BudgetingPage } from '../budgeting-page/budgeting-page';

@Component({
  selector: 'app-budgeting-layout',
  imports: [BudgetingPage],
  templateUrl: './budgeting-layout.html',
  styleUrl: './budgeting-layout.scss',
})
export class BudgetingLayout implements OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Budgeting | Pentacore');
  }
}
