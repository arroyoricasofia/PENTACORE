import { Component, inject } from '@angular/core';
import {Router, RouterLink, RouterOutlet} from '@angular/router';
import { Menubar } from 'primeng/menubar';
import { PrimeTemplate } from 'primeng/api';
import { Dialog } from 'primeng/dialog';
import {AuthService} from '../../../core/services/auth-service';

@Component({
  selector: 'app-auth-layout',
  imports: [RouterOutlet, Menubar, RouterLink, PrimeTemplate, Dialog],
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.scss',
})
export class AuthLayout {
  displayContact = false;
  protected auth = inject(AuthService)
  private router = inject(Router)

  showContactDialog() {
    this.displayContact = true;
  }

  onLogout() {
    this.auth.logout().subscribe({
      next: () => this.router.navigate(['/']),
      error: () => this.router.navigate(['/'])
    });
  }
}
