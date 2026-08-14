import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-privacy-policy-page',
  imports: [],
  templateUrl: './privacy-policy-page.html',
  styleUrl: './privacy-policy-page.scss',
})
export class PrivacyPolicyPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  ngOnInit(): void {
    this.titleService.setTitle(`Privacy Policy | ${this.brandThemeService.companyName()}`);
  }
}
