import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';

@Component({
  selector: 'app-create-accounts-page',
  imports: [],
  templateUrl: './create-accounts-page.html',
  styleUrl: './create-accounts-page.scss',
})
export class CreateAccountsPage implements OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Create Account | Pentacore');
  }
}
