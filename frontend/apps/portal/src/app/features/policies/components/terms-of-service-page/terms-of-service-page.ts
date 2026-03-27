import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';

@Component({
  selector: 'app-terms-of-service-page',
  imports: [],
  templateUrl: './terms-of-service-page.html',
  styleUrl: './terms-of-service-page.scss',
})
export class TermsOfServicePage implements OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Terms of Service | Pentacore');
  }
}
