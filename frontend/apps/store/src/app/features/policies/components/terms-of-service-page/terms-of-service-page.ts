import { Component, inject, OnInit } from '@angular/core';
import { CommonModule, Location } from '@angular/common'; // Import Location
import { Title } from '@angular/platform-browser';

@Component({
  selector: 'app-terms-of-service-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './terms-of-service-page.html',
  styleUrl: './terms-of-service-page.scss',
})
export class TermsOfServicePage implements OnInit {
  private titleService = inject(Title);
  private location = inject(Location);

  goBack() {
    this.location.back(); // Navigates back to Register page
  }

  ngOnInit() {
    this.titleService.setTitle('Terms of Service');
  }
}
