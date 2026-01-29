import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AutoCompleteModule } from 'primeng/autocomplete';
import { IconFieldModule } from 'primeng/iconfield';
import { InputIconModule } from 'primeng/inputicon';
import { InputTextModule } from 'primeng/inputtext';
@Component({
  selector: 'app-guest-header',
  imports: [RouterLink, AutoCompleteModule, IconFieldModule, InputIconModule, InputTextModule],
  templateUrl: './guest-header.html',
  styleUrl: './guest-header.scss',
})
export class GuestHeader {}
