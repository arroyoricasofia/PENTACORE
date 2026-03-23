import { Component, inject, OnInit } from '@angular/core';
import { Title } from '@angular/platform-browser';

@Component({
  selector: 'app-returns-timeline-page',
  imports: [],
  templateUrl: './returns-timeline-page.html',
  styleUrl: './returns-timeline-page.scss',
})
export class ReturnsTimelinePage implements OnInit {
  private titleService = inject(Title);

  ngOnInit() {
    this.titleService.setTitle('Return Timeline');
  }
}
