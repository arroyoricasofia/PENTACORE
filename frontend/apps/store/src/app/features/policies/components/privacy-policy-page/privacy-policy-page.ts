import { Component, inject, OnInit } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { Title } from '@angular/platform-browser';

@Component({
  selector: 'app-privacy-policy-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './privacy-policy-page.html',
  styleUrl: './privacy-policy-page.scss',
})
export class PrivacyPolicyPage implements OnInit {
  private titleService = inject(Title);
  private location = inject(Location);

  goBack() {
    this.location.back();
  }

  ngOnInit() {
    this.titleService.setTitle('Privacy Policy');
  }
}
