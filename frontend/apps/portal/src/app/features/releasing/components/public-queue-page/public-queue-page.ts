import { ChangeDetectorRef, Component, inject, NgZone, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute } from '@angular/router';
import { ReleasingApiService } from '../../services/releasing-api';
import { WarehouseReleaseQueueDto, WarehouseReleaseQueueStatus } from '@pentacore/models';
import { Subject, takeUntil } from 'rxjs';

@Component({
  selector: 'app-public-queue-page',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './public-queue-page.html',
  styleUrl: './public-queue-page.scss',
})
export class PublicQueuePage implements OnInit, OnDestroy {
  private route = inject(ActivatedRoute);
  private apiService = inject(ReleasingApiService);
  private cdr = inject(ChangeDetectorRef);
  private ngZone = inject(NgZone);
  private destroy$ = new Subject<void>();

  warehouseId: string | null = null;
  inQueue: WarehouseReleaseQueueDto[] = [];
  processing: WarehouseReleaseQueueDto[] = [];
  isLoading = true;

  ngOnInit(): void {
    this.warehouseId = this.route.snapshot.paramMap.get('id');
    if (this.warehouseId) {
      this.isLoading = true;
      
      // 1. Initial HTTP Load
      this.apiService.getQueue(this.warehouseId)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (queue) => {
            this.updateQueue(queue);
            this.isLoading = false;
            this.cdr.detectChanges();
          },
          error: (err) => {
            console.error('Initial Load Error:', err);
            this.isLoading = false;
            this.cdr.detectChanges();
          }
        });

      // 2. Real-time stream
      this.apiService
        .getQueueStream(this.warehouseId)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (queue) => {
            this.ngZone.run(() => {
              this.updateQueue(queue);
              this.cdr.detectChanges();
            });
          },
          error: (err) => {
            console.error('SSE Error:', err);
          },
        });
    }
  }

  private updateQueue(queue: WarehouseReleaseQueueDto[]): void {
    this.inQueue = queue.filter(
      (item) => item.status === WarehouseReleaseQueueStatus.WAITING
    );
    this.processing = queue.filter(
      (item) => item.status === WarehouseReleaseQueueStatus.PROCESSING
    );
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
