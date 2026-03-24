import { Title } from '@angular/platform-browser';
import { Component, OnInit, inject } from '@angular/core';

@Component({
  selector: 'app-content-manage-page',
  imports: [],
  templateUrl: './content-manage-page.html',
  styleUrl: './content-manage-page.scss',
})
export class ContentManagePage implements OnInit {
  private titleService = inject(Title);

  ngOnInit(): void {
    this.titleService.setTitle('Content Management | Pentacore');
  }
}
