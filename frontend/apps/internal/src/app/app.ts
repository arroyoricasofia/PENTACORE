import { Component, signal, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { ToastModule } from 'primeng/toast';
import { ConfirmationService } from 'primeng/api';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ToastModule, ConfirmDialogModule],
  templateUrl: './app.html',
  styleUrl: './app.scss',
})
export class App {
  protected readonly title = signal('internal');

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
}
