import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

@Component({
  selector: 'app-orders-container-page',
  standalone: true,
  imports: [CommonModule, RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './orders-container-page.html',
  styleUrl: './orders-container-page.scss',
})
export class OrdersContainerPage {
  tabs = [
    { label: 'Orders List', routePath: '/orders/list', icon: 'pi pi-shopping-bag' },
    { label: 'Agents', routePath: '/orders/agents', icon: 'pi pi-users' },
    { label: 'Delivery Settings', routePath: '/orders/delivery-fees', icon: 'pi pi-truck' },
  ];
}

