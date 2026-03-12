import { Component, HostListener, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';

@Component({
  selector: 'app-categories-selector',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './categories-selector.html',
  styleUrl: './categories-selector.scss',
})
export class CategoriesSelector {
  isSidebarOpen = false;
  selectedCategory = '';

  @Output() categorySelected = new EventEmitter<string>();

  isOpen: boolean[] = [true, true];

  toggleSidebar() {
    this.isSidebarOpen = !this.isSidebarOpen;
  }

  toggleCategory(index: number) {
    this.isOpen[index] = !this.isOpen[index];
  }

  selectCategory(name: string) {
    this.selectedCategory = name;
    this.categorySelected.emit(name);

    if (window.innerWidth < 992) {
      this.isSidebarOpen = false;
    }
  }

  @HostListener('window:resize', ['$event'])
  onResize(event: UIEvent) {
    if ((event.target as Window).innerWidth >= 992) {
      this.isSidebarOpen = false;
    }
  }
}
