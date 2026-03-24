import { Component, inject, OnInit } from '@angular/core';
import { Title } from '@angular/platform-browser';

@Component({
  selector: 'app-returns-details-page',
  imports: [],
  templateUrl: './returns-details-page.html',
  styleUrl: './returns-details-page.scss',
})
export class ReturnsDetailsPage implements OnInit {
  private titleService = inject(Title);

  ngOnInit() {
    this.titleService.setTitle('Return Details');
  }
}
