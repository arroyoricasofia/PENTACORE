import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';
import { BudgetingPage } from '../budgeting-page/budgeting-page';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-budgeting-layout',
  imports: [BudgetingPage],
  templateUrl: './budgeting-layout.html',
  styleUrl: './budgeting-layout.scss',
})
export class BudgetingLayout implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  ngOnInit(): void {
    this.titleService.setTitle(`Budgeting | ${this.brandThemeService.companyName()}`);
  }
}
