import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { GeneratedFaviconSet } from '@pentacore/validators';

@Injectable({
  providedIn: 'root',
})
export class BrandSettingsApiService {
  private http = inject(HttpClient);
  private base = 'brand';

  /** Fetch all brand settings map */
  getSettings(): Observable<Record<string, unknown>> {
    return this.http.get<Record<string, unknown>>(this.base);
  }

  /** Update a key-value setting */
  updateSetting(key: string, value: unknown): Observable<unknown> {
    return this.http.put(this.base, { key, value });
  }

  /** Upload a brand asset image.
   * Note: the global apiResponseInterceptor unwraps { data: ... } envelopes,
   * so subscribers receive the file object directly, not wrapped in { data }.
   */
  uploadAsset(file: File): Observable<{ id: string; url: string; originalFilename?: string }> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<{ id: string; url: string; originalFilename?: string }>(
      `${this.base}/upload`,
      formData
    );
  }

  /** Upload a master image to automatically generate multi-size platform favicons */
  uploadFavicon(file: File, target: 'store' | 'portal'): Observable<GeneratedFaviconSet> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('target', target);
    return this.http.post<GeneratedFaviconSet>(`${this.base}/favicon`, formData);
  }
}
