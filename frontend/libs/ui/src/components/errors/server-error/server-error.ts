import { Component } from '@angular/core';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-server-error',
  standalone: true,
  imports: [ButtonModule],
  templateUrl: './server-error.html',
  styleUrl: './server-error.scss',
})
export class ServerError {
  goBack() {
    window.history.back();
  }
}
