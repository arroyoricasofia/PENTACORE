import { Component } from '@angular/core';

@Component({
  selector: 'app-feedback-page',
  standalone: true,
  imports: [],
  templateUrl: './feedback-page.html',
  styleUrl: './feedback-page.scss',
})
export class FeedbackPage {
  onUploadClick(): void {
    const input = document.getElementById('photo-upload') as HTMLInputElement;
    input?.click();
  }

  onFileChange(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = input.files ? Array.from(input.files) : [];
    console.log('Selected files:', files);
    // handle files as needed
  }

  submitFeedback(): void {
    // handle submission
    console.log('Feedback submitted');
  }
}
