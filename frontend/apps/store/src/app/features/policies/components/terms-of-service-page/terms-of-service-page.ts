import { Component, inject, OnInit } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { Title } from '@angular/platform-browser';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-terms-of-service-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './terms-of-service-page.html',
  styleUrl: './terms-of-service-page.scss',
})
export class TermsOfServicePage implements OnInit {
  private titleService = inject(Title);
  private location = inject(Location);
  protected brandThemeService = inject(BrandThemeService);

  goBack(): void {
    this.location.back();
  }

  ngOnInit(): void {
    this.titleService.setTitle(`Terms of Service | ${this.brandThemeService.companyName()}`);
  }
}

