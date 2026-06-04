import { Component, inject, OnInit, signal } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MessageService } from 'primeng/api';
import { ToastModule } from 'primeng/toast';
import { ButtonModule } from 'primeng/button';
import { InputTextModule } from 'primeng/inputtext';
import { CheckboxModule } from 'primeng/checkbox';
import { SkeletonModule } from 'primeng/skeleton';
import { FacebookPagesApiService } from '../../services/facebook-pages-api';
import { UpdateFacebookPageRequest } from '@pentacore/validators';

@Component({
  selector: 'app-edit-facebook-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ToastModule,
    ButtonModule,
    InputTextModule,
    CheckboxModule,
    SkeletonModule,
  ],
  providers: [MessageService],
  templateUrl: './edit-facebook-page.html',
  styleUrl: './edit-facebook-page.scss',
})
export class EditFacebookPage implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(FacebookPagesApiService);
  private messageService = inject(MessageService);
  private title = inject(Title);

  pageId = '';
  isLoading = signal(true);
  isSubmitting = signal(false);

  formData = signal({
    name: '',
    accessToken: '',
    isActive: true,
  });

  facebookPageId = signal(''); // Display-only

  updateField<K extends keyof ReturnType<typeof this.formData>>(
    field: K,
    value: ReturnType<typeof this.formData>[K]
  ) {
    this.formData.update(v => ({ ...v, [field]: value }));
  }

  ngOnInit() {
    this.title.setTitle('Edit Facebook Page │ Pentacore');
    this.pageId = this.route.snapshot.paramMap.get('id') ?? '';
    if (this.pageId) {
      this.loadPage();
    }
  }

  loadPage() {
    this.isLoading.set(true);
    this.api.get(this.pageId).subscribe({
      next: page => {
        this.formData.set({
          name: page.name ?? '',
          accessToken: '',
          isActive: page.isActive,
        });
        this.facebookPageId.set(page.pageId);
        this.isLoading.set(false);
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load Facebook page.',
        });
        this.isLoading.set(false);
      },
    });
  }

  goBack() {
    this.router.navigate(['/facebook-pages']);
  }

  onSubmit() {
    const data = this.formData();
    if (!data.name) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation',
        detail: 'Page name is required.',
      });
      return;
    }

    const dto: UpdateFacebookPageRequest = {
      name: data.name,
      isActive: data.isActive,
    };

    if (data.accessToken) {
      dto.accessToken = data.accessToken;
    }

    this.isSubmitting.set(true);
    this.api.update(this.pageId, dto).subscribe({
      next: () => {
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Facebook page updated.',
        });
        setTimeout(() => this.router.navigate(['/facebook-pages']), 500);
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to update Facebook page.',
        });
        this.isSubmitting.set(false);
      },
    });
  }
}
