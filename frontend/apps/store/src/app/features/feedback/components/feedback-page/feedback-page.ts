import { Component, inject, OnInit } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';
import { MessageService } from 'primeng/api';
import {BrandThemeService} from '../../../../core/services/brand-theme.service';

@Component({
  selector: 'app-feedback-page',
  standalone: true,
  imports: [ButtonModule],
  templateUrl: './feedback-page.html',
  styleUrl: './feedback-page.scss',
})
export class FeedbackPage implements OnInit {
  private titleService = inject(Title);
  private messageService = inject(MessageService);
  private selectedFileCount = 0;
  protected brandThemeService = inject(BrandThemeService);

  onUploadClick(): void {
    const input = document.getElementById('photo-upload') as HTMLInputElement;
    input?.click();
  }

  onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = input.files ? Array.from(input.files) : [];
    this.selectedFileCount = files.length;

    this.messageService.add({
      severity: files.length > 0 ? 'info' : 'warn',
      summary: files.length > 0 ? 'Files Selected' : 'No Files Selected',
      detail:
        files.length > 0
          ? `${files.length} file${files.length === 1 ? '' : 's'} attached to your feedback draft.`
          : 'Choose at least one image if you want to include attachments.',
    });
  }

  submitFeedback(): void {
    const feedbackInput = document.getElementById('improve') as HTMLTextAreaElement | null;
    const feedback = feedbackInput?.value.trim() || '';

    if (!feedback) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Feedback Required',
        detail: 'Please describe what we can improve before submitting your feedback.',
      });
      return;
    }

    this.messageService.add({
      severity: 'error',
      summary: 'Submission Unavailable',
      detail:
        this.selectedFileCount > 0
          ? 'Feedback submission is not connected yet, so your message and attachments were not sent.'
          : 'Feedback submission is not connected yet, so your message was not sent.',
    });
  }

  ngOnInit() {
    this.titleService.setTitle(`Feedback | ${this.brandThemeService.companyName()}`);
  }
}
