import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import {BrandThemeService} from '../../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-feedback-details-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './feedback-details-page.html',
  styleUrl: './feedback-details-page.scss',
})
export class FeedbackDetailsPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  ngOnInit(): void {
    this.titleService.setTitle(`Feedback Details | ${this.brandThemeService.companyName()}`);
  }
}
