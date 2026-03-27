import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';

@Component({
  selector: 'app-privacy-policy-page',
  imports: [],
  templateUrl: './privacy-policy-page.html',
  styleUrl: './privacy-policy-page.scss',
})
export class PrivacyPolicyPage implements OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Privacy Policy | Pentacore');
  }
}
