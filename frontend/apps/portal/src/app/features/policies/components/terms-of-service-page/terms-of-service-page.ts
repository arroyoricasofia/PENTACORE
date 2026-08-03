import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-terms-of-service-page',
  imports: [],
  templateUrl: './terms-of-service-page.html',
  styleUrl: './terms-of-service-page.scss',
})
export class TermsOfServicePage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  ngOnInit(): void {
    this.titleService.setTitle(`Terns of Service | ${this.brandThemeService.companyName()}`);
  }
}
