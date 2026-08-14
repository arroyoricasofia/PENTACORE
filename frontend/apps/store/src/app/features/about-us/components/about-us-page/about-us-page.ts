import {Component, inject} from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { RouterLink } from '@angular/router';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-about-us-page',
  imports: [ButtonModule, RouterLink],
  templateUrl: './about-us-page.html',
  styleUrl: './about-us-page.scss',
})
export class AboutUsPage {
  protected brandThemeService = inject(BrandThemeService);
}
