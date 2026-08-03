import { Title } from '@angular/platform-browser';
import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InputGroupModule } from 'primeng/inputgroup';
import { InputGroupAddonModule } from 'primeng/inputgroupaddon';
import { AutoCompleteCompleteEvent, AutoCompleteModule } from 'primeng/autocomplete';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { ToastModule } from 'primeng/toast';
import { MessageService } from 'primeng/api';
import {BrandThemeService} from '../../../../../core/services/brand-theme.service';

interface FeedbackOrder {
  id: string;
  customer: string;
  date: string;
  isNew: boolean;
  isLink: boolean;
  email: string;
  phone: string;
  feedback: string;
  images: (string | null)[];
}

@Component({
  selector: 'app-feedback-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    InputGroupModule,
    InputGroupAddonModule,
    AutoCompleteModule,
    TableModule,
    ButtonModule,
    DialogModule,
    ToastModule,
  ],
  providers: [MessageService],
  templateUrl: './feedback-page.html',
  styleUrl: './feedback-page.scss',
})
export class FeedbackPage implements OnInit {
  private titleService = inject(Title);
  protected readonly brandThemeService = inject(BrandThemeService);

  ngOnInit(): void {
    this.titleService.setTitle(`Feedback | ${this.brandThemeService.companyName()}`);
  }

  private messageService = inject(MessageService);

  orders: FeedbackOrder[] = [
    {
      id: 'ORD-2025-001',
      customer: 'Juan Dela Cruz',
      date: 'January 1, 2026',
      isNew: true,
      isLink: false,
      email: 'juan@gmail.com',
      phone: '09876352211',
      feedback: 'The delivery took longer than expected and the packaging was damaged on arrival.',
      images: [null, null],
    },
    {
      id: 'ORD-2025-002',
      customer: 'Pepito Dela Cruz',
      date: 'January 2, 2026',
      isNew: false,
      isLink: false,
      email: 'pepito@gmail.com',
      phone: '09876352212',
      feedback: 'Great service overall!',
      images: [null],
    },
    {
      id: 'ORD-2025-003',
      customer: 'Juan Del Mundo',
      date: '',
      isNew: false,
      isLink: false,
      email: '',
      phone: '',
      feedback: '',
      images: [],
    },
    {
      id: 'ORD-2025-004',
      customer: 'Juan Del Mundo',
      date: '',
      isNew: false,
      isLink: true,
      email: '',
      phone: '',
      feedback: '',
      images: [],
    },
    {
      id: 'ORD-2025-005',
      customer: 'Juan Del Mundo',
      date: '',
      isNew: false,
      isLink: false,
      email: '',
      phone: '',
      feedback: '',
      images: [],
    },
    {
      id: 'ORD-2025-006',
      customer: 'Juan Del Mundo',
      date: '',
      isNew: false,
      isLink: false,
      email: '',
      phone: '',
      feedback: '',
      images: [],
    },
    {
      id: 'ORD-2025-007',
      customer: 'Juan Del Mundo',
      date: '',
      isNew: false,
      isLink: false,
      email: '',
      phone: '',
      feedback: '',
      images: [],
    },
  ];

  searchValue = '';
  filteredSuggestions: string[] = [];
  showFeedbackDialog = false;
  selectedFeedback: FeedbackOrder | null = null;

  onSearchComplete(event: AutoCompleteCompleteEvent) {
    this.filteredSuggestions = this.orders
      .map(o => o.id)
      .filter(id => id.toLowerCase().includes(event.query.toLowerCase()));
  }

  onFilter() {
    alert('Filter menu opened!');
  }

  onDetails(order: FeedbackOrder) {
    this.selectedFeedback = order;
    this.showFeedbackDialog = true;
  }

  markAsReviewed() {
    if (this.selectedFeedback) {
      this.selectedFeedback.isNew = false;
      this.showFeedbackDialog = false;
      this.messageService.add({
        severity: 'success',
        summary: 'Marked as Reviewed',
        detail: `Feedback for ${this.selectedFeedback.id} has been reviewed.`,
        life: 4000,
      });
    }
  }
}
