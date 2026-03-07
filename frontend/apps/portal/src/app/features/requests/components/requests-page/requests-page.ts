import { Component } from '@angular/core';
import { ɵɵRouterOutlet } from "@angular/router/testing";

@Component({
  selector: 'app-requests-page',
  imports: [ɵɵRouterOutlet],
  templateUrl: './requests-page.html',
  styleUrl: './requests-page.scss',
})
export class RequestsPage {}
