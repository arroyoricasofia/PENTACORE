import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Sidebar } from '../components/sidebar/sidebar';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-internal-layout',
  imports: [RouterOutlet, Sidebar, CommonModule],
  templateUrl: './internal-layout.html',
  styleUrl: './internal-layout.scss',
})
export class InternalLayout {
  isSidebarCollapsed = false;

  onSidebarToggle() {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
  }
}
