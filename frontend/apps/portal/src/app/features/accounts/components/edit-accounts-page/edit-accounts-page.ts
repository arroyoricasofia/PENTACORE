import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';

@Component({
  selector: 'app-edit-accounts-page',
  imports: [],
  templateUrl: './edit-accounts-page.html',
  styleUrl: './edit-accounts-page.scss',
})
export class EditAccountsPage implements OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Edit Account | Pentacore');
  }
}
