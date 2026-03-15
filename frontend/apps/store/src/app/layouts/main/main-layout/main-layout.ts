import {Component, inject} from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { GuestHeader } from '../components/guest-header/guest-header';
import {AuthService} from '../../../core/services/auth-service';
import {RegisteredHeader} from '../components/registered-header/registered-header';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, GuestHeader, RegisteredHeader],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss',
})
export class MainLayout {
  protected auth = inject(AuthService);
}
