import {Component, inject} from '@angular/core';
import { CommonModule } from '@angular/common';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-shop-footer',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './shop-footer.html',
  styleUrl: './shop-footer.scss',
})
export class ShopFooter {
  protected brandThemeService = inject(BrandThemeService);
}
