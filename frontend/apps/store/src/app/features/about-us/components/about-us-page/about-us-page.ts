import { Component, inject, OnInit, ChangeDetectionStrategy } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Meta, Title } from '@angular/platform-browser';
import { BrandThemeService } from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-about-us-page',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './about-us-page.html',
  styleUrl: './about-us-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AboutUsPage implements OnInit {
  protected brandThemeService = inject(BrandThemeService);
  private titleService = inject(Title);
  private metaService = inject(Meta);

  ngOnInit(): void {
    const company = this.brandThemeService.companyName() || 'Pentacore';
    this.titleService.setTitle(`About Us | ${company} Corporation`);

    this.metaService.updateTag({
      name: 'description',
      content: `Learn about ${company} Corporation, a trusted supplier of premium Marine Plywood in the Philippines, providing high-quality wood panel solutions.`,
    });
  }
}
