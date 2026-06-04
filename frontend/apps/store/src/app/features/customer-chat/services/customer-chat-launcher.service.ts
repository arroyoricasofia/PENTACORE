import { Injectable, signal } from '@angular/core';

@Injectable({
  providedIn: 'root',
})
export class CustomerChatLauncherService {
  private readonly openRequestId = signal(0);

  getOpenRequestId(): number {
    return this.openRequestId();
  }

  requestOpenChat(): void {
    this.openRequestId.update(value => value + 1);
  }
}
