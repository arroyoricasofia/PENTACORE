import { Component, signal, inject, OnInit } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ConfirmationService } from 'primeng/api';
import { BrandThemeService } from './core/services/brand-theme.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ToastModule, ConfirmDialogModule],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App implements OnInit {
  protected readonly title = signal('internal');
  private brandThemeService = inject(BrandThemeService);

  constructor() {
    const confirmationService = inject(ConfirmationService);
    const originalConfirm = confirmationService.confirm.bind(confirmationService);

    confirmationService.confirm = (confirmation: import('primeng/api').Confirmation) => {
      originalConfirm({
        // Reset properties so they don't leak from previous invocations
        acceptButtonStyleClass: undefined,
        rejectButtonStyleClass: undefined,
        acceptButtonProps: undefined,
        rejectButtonProps: undefined,
        acceptLabel: 'Yes',
        rejectLabel: 'No',
        ...confirmation,
      });
      return confirmationService;
    };
  }

  ngOnInit(): void {
    this.brandThemeService.loadBrandSettings().subscribe({
      error: () => {
        // Soft fallback if server offline during initial boot
      },
    });
  }
}
