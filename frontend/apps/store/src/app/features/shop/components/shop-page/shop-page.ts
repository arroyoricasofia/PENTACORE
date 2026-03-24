import { Component, inject, OnInit } from '@angular/core';
import { Title } from '@angular/platform-browser';

@Component({
  selector: 'app-shop-page',
  imports: [],
  templateUrl: './shop-page.html',
  styleUrl: './shop-page.scss',
})
export class ShopPage implements OnInit {
  private titleService = inject(Title);

  ngOnInit() {
    this.titleService.setTitle('Shop');
  }
}
