import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';
import { TabsModule } from 'primeng/tabs';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';

@Component({
  selector: 'app-promotions-layout',
  imports: [TabsModule, RouterOutlet],
  templateUrl: './promotions-layout.html',
  styleUrl: './promotions-layout.scss',
})
export class PromotionsLayout implements OnInit {
  private titleService = inject(Title);

  private router = inject(Router);

  activeTab = 'events';

  ngOnInit(): void {
    this.titleService.setTitle('Promotions | Pentacore');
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
    else if (url.includes('points-settings')) this.activeTab = 'points-settings';
    else this.activeTab = 'events';
  }
}
