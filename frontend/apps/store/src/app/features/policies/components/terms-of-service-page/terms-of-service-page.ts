import { Component, inject } from '@angular/core';
import { CommonModule, Location } from '@angular/common'; // Import Location

@Component({
  selector: 'app-terms-of-service-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './terms-of-service-page.html',
  styleUrl: './terms-of-service-page.scss',
})
export class TermsOfServicePage {
  private location = inject(Location);

  goBack() {
    this.location.back(); // Navigates back to Register page
  }
}
