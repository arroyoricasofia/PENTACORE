import { CommonModule } from '@angular/common';
import { Component, inject, Input } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { TabsModule } from 'primeng/tabs';

@Component({
  selector: 'app-returns-tabs',
  standalone: true,
  imports: [TabsModule, CommonModule],
  templateUrl: './returns-tabs.html',
  styleUrl: './returns-tabs.scss',
})
export class ReturnsTabs {
  @Input() activeTab: 0 | 1 = 0;
 
  private router = inject(Router);
  private route = inject(ActivatedRoute);
 
  onTabChange(index: number | string | undefined): void {
    const tabIndex = Number(index);
    const returnId = this.route.snapshot.paramMap.get('return_id');
    if (!returnId) return;

    const target = tabIndex === 0 ? 'details' : 'timeline';
    this.router.navigate(['/account/returns', returnId, target]);
  }
}
