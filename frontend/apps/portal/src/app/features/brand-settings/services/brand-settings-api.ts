import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';

@Injectable({
  providedIn: 'root',
})
export class BrandSettingsApiService {
  private http = inject(HttpClient);
  private base = 'brand';

}
