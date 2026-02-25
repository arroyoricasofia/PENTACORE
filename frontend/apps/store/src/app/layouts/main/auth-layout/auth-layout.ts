import { Component } from '@angular/core';
import { RouterLink, RouterOutlet } from '@angular/router';
import { Menubar } from 'primeng/menubar';
import { PrimeTemplate } from 'primeng/api';
import { Dialog } from 'primeng/dialog';

@Component({
  selector: 'app-auth-layout',
  imports: [RouterOutlet, Menubar, RouterLink, PrimeTemplate, Dialog],
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.scss',
})
export class AuthLayout {
  displayContact = false;

  showContactDialog() {
    this.displayContact = true;
  }
}
