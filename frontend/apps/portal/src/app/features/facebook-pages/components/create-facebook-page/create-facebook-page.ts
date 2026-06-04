import { Component, inject, signal, OnInit } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { FacebookPagesApiService } from '../../services/facebook-pages-api';

@Component({
  selector: 'app-create-facebook-page',
  standalone: true,
  imports: [CommonModule, FormsModule, ToastModule, ButtonModule, InputTextModule],
  providers: [MessageService],
  templateUrl: './create-facebook-page.html',
  styleUrl: './create-facebook-page.scss',
})
export class CreateFacebookPage implements OnInit {
  private router = inject(Router);
  private api = inject(FacebookPagesApiService);
  private messageService = inject(MessageService);
  private title = inject(Title);

  formData = signal({
    pageId: '',
    name: '',
    accessToken: '',
  });

  isSubmitting = signal(false);

  ngOnInit(): void {
    this.title.setTitle('Create Facebook Page │ Pentacore');
  }

  updateField<K extends keyof ReturnType<typeof this.formData>>(
    field: K,
    value: ReturnType<typeof this.formData>[K]
  ) {
    this.formData.update(v => ({ ...v, [field]: value }));
  }

  goBack() {
    this.router.navigate(['/facebook-pages']);
  }

  onSubmit() {
    const data = this.formData();
    if (!data.pageId || !data.name || !data.accessToken) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation',
        detail: 'All fields are required.',
      });
      return;
    }

    this.isSubmitting.set(true);
    this.api.create(data).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Facebook page created.',
        });
        setTimeout(() => this.router.navigate(['/facebook-pages']), 500);
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to create Facebook page.',
        });
        this.isSubmitting.set(false);
      },
    });
  }
}
