import { Component } from '@angular/core';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-unauthorized',
  standalone: true,
  imports: [ButtonModule],
  templateUrl: './unauthorized.html',
  styleUrl: './unauthorized.scss',
})  
export class Unauthorized {
  goBack() {
    window.history.back();
  }
}
