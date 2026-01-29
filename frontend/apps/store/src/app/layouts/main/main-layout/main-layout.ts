import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { GuestHeader } from '../components/guest-header/guest-header';

@Component({
  selector: 'app-main-layout',
  imports: [RouterOutlet, GuestHeader],
  templateUrl: './main-layout.html',
  styleUrl: './main-layout.scss',
})
export class MainLayout {}
