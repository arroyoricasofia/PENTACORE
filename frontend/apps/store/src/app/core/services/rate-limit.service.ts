import { Injectable, signal, computed, OnDestroy } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class RateLimitService implements OnDestroy {
  /** Timestamp when the rate-limit window expires. Null when not rate-limited. */
  readonly rateLimitedUntil = signal<Date | null>(null);

  /** Interval reference for the per-second countdown tick. */
  private _intervalRef: ReturnType<typeof setInterval> | null = null;

  /** True while still within the rate-limit window. */
  readonly isRateLimited = computed(() => {
    const until = this.rateLimitedUntil();
    return until !== null && until > new Date();
  });

  /** Seconds remaining in the current rate-limit window (0 when clear). */
  readonly secondsRemaining = signal(0);

  /**
   * Call this from the interceptor when a 429 is received.
   * @param retryAfterSeconds Value from the Retry-After header, default 60.
   */
  setRateLimit(retryAfterSeconds: number): void {
    // Don't reset if we're already tracking a longer remaining time
    const existing = this.rateLimitedUntil();
    const newExpiry = new Date(Date.now() + retryAfterSeconds * 1000);
    if (existing && existing > newExpiry) return;

    this.rateLimitedUntil.set(newExpiry);
    this.secondsRemaining.set(retryAfterSeconds);

    // Clear any existing interval before starting a new one
    this._clearInterval();

    this._intervalRef = setInterval(() => {
      const until = this.rateLimitedUntil();
      if (!until) {
        this._clearInterval();
        this.secondsRemaining.set(0);
        return;
      }
      const remaining = Math.ceil((until.getTime() - Date.now()) / 1000);
      if (remaining <= 0) {
        this._clearInterval();
        this.rateLimitedUntil.set(null);
        this.secondsRemaining.set(0);
      } else {
        this.secondsRemaining.set(remaining);
      }
    }, 1000);
  }

  private _clearInterval(): void {
    if (this._intervalRef !== null) {
      clearInterval(this._intervalRef);
      this._intervalRef = null;
    }
  }

  ngOnDestroy(): void {
    this._clearInterval();
  }
}
