import { Component, inject, OnInit } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { Title } from '@angular/platform-browser';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-privacy-policy-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './privacy-policy-page.html',
  styleUrl: './privacy-policy-page.scss',
})
export class PrivacyPolicyPage implements OnInit {
  private titleService = inject(Title);
  private location = inject(Location);
  protected brandThemeService = inject(BrandThemeService);

  goBack() {
    this.location.back();
  }

  ngOnInit() {
    this.titleService.setTitle(`Privacy Policy | ${this.brandThemeService.companyName()}`);
  }
}
