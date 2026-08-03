import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-create-accounts-page',
  imports: [],
  templateUrl: './create-accounts-page.html',
  styleUrl: './create-accounts-page.scss',
})
export class CreateAccountsPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  ngOnInit(): void {
    this.titleService.setTitle(`Create Account | ${this.brandThemeService.companyName()}`);
  }
}
