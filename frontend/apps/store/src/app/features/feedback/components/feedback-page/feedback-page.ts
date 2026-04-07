import { Component, inject, OnInit } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-feedback-page',
  standalone: true,
  imports: [ButtonModule],
  templateUrl: './feedback-page.html',
  styleUrl: './feedback-page.scss',
})
export class FeedbackPage implements OnInit {
  private titleService = inject(Title);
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

  ngOnInit() {
    this.titleService.setTitle('Feedback');
  }
}
