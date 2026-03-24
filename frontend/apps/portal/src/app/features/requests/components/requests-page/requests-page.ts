import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { TabsModule } from 'primeng/tabs';
import { filter } from 'rxjs';

@Component({
  selector: 'app-requests-page',
  standalone: true,
  imports: [CommonModule, RouterOutlet, TabsModule], // Added CommonModule for ngClass
  templateUrl: './requests-page.html',
  styleUrl: './requests-page.scss',
})
export class RequestsPage implements OnInit {
  private titleService = inject(Title);

  // Set the default active tab to match your wireframe
  activeTab = 'Refunds';
  private router = inject(Router);

  ngOnInit() {
    this.titleService.setTitle('Requests | Pentacore');
    this.setActiveTab(this.router.url);

    this.router.events
      .pipe(filter(e => e instanceof NavigationEnd))
      .subscribe((e: NavigationEnd) => {
        this.setActiveTab(e.urlAfterRedirects);
      });
  }

  onTabChange(value: string | number | undefined) {
    if (!value) return;
    this.router.navigate(['/requests', value.toString()]);
  }

  private setActiveTab(url: string) {
    if (url.includes('exchange')) this.activeTab = 'exchange';
    else if (url.includes('feedback')) this.activeTab = 'feedback';
    else this.activeTab = 'refunds';
  }
}
