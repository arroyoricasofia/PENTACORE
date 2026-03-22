import { Component, inject, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ButtonModule } from 'primeng/button';
import { TagModule } from 'primeng/tag';
import { Title } from '@angular/platform-browser';
import { Router, ActivatedRoute } from '@angular/router'; // 1. Import ActivatedRoute

@Component({
  selector: 'app-returns-page',
  standalone: true,
  imports: [CommonModule, ButtonModule, TagModule],
  templateUrl: './returns-page.html',
  styleUrl: './returns-page.scss',
})
export class ReturnsPage implements OnInit {
  private titleService = inject(Title);
  requests = [
    {
      id: 'REQ-2026-001',
      orderId: 'ORD-2025-003',
      productName: 'Oak Marine Laminated Plywood',
      status: 'Ongoing',
      image:
        'https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcTAJrXkTDDEAKw7WfBLGsR0PDAUYFY67kwstg&s',
    },
  ];

  private router = inject(Router);
  private route = inject(ActivatedRoute);

  viewDetails(returnId: string) {
    // 3. Update Navigation Logic
    // This tells Angular: "Take current URL, add the ID, then add '/details'"
    // Result: /account/returns/REQ-2026-001/details
    this.router.navigate([returnId, 'details'], { relativeTo: this.route });
  }

  ngOnInit() {
    this.titleService.setTitle('Returns');
  }
}
