import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { ButtonModule } from 'primeng/button';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { TabsModule } from 'primeng/tabs';
import { filter } from 'rxjs';
import { PermissionAction } from '@pentacore/models';
import { AuthService } from '../../../../../core/services/auth-service';

@Component({
  selector: 'app-events-layout',
  imports: [
    RouterOutlet,
    ButtonModule,
    TabsModule,
    AutoCompleteModule,
    InputGroupModule,
    InputGroupAddonModule,
  ],
  templateUrl: './events-layout.html',
  styleUrl: './events-layout.scss',
})
export class EventsLayout implements OnInit {
  private titleService = inject(Title);

  private router = inject(Router);
  protected authService = inject(AuthService);

  readonly PermissionAction = PermissionAction;

  activeTab = 'ongoing';
  suggestions: string[] = [];

  ngOnInit(): void {
    this.titleService.setTitle('Events | Pentacore');
    this.setActiveTab(this.router.url);

    this.router.events
      .pipe(filter(e => e instanceof NavigationEnd))
      .subscribe((e: NavigationEnd) => {
        this.setActiveTab(e.urlAfterRedirects);
      });
  }

  onTabChange(value: string | number | undefined): void {
    if (!value) return;
    this.router.navigate(['/promotions/events', value.toString()]);
  }

  private setActiveTab(url: string): void {
    if (url.includes('upcoming')) this.activeTab = 'upcoming';
    else if (url.includes('history')) this.activeTab = 'history';
    else this.activeTab = 'ongoing';
  }

  onSearch(event: { query: string }): void {
    this.suggestions = ['Summer Marine Sale', 'New Year Sale', 'Christmas Sale'].filter(s =>
      s.toLowerCase().includes(event.query.toLowerCase())
    );
  }

  onCreateEvent(): void {
    this.router.navigate(['/promotions/events/create']);
  }
}
