import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';
import { TabsModule } from 'primeng/tabs';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-promotions-layout',
  imports: [TabsModule, RouterOutlet],
  templateUrl: './promotions-layout.html',
  styleUrl: './promotions-layout.scss',
})
export class PromotionsLayout implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  private router = inject(Router);

  activeTab = 'coupons';

  ngOnInit(): void {
    this.titleService.setTitle(`Promotions | ${this.brandThemeService.companyName()}`);
    this.setActiveTab(this.router.url);

    this.router.events
      .pipe(filter(e => e instanceof NavigationEnd))
      .subscribe((e: NavigationEnd) => {
        this.setActiveTab(e.urlAfterRedirects);
      });
  }

  onTabChange(value: string | number | undefined): void {
    this.router.navigate(['/promotions', value]);
  }

  private setActiveTab(url: string): void {
    if (url.includes('coupons')) this.activeTab = 'coupons';
    else this.activeTab = 'coupons';
  }
}
