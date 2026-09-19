import { HttpClient } from '@angular/common/http';
import { inject, Injectable, signal } from '@angular/core';
import { Observable, map, of, tap, catchError } from 'rxjs';
import { Category, SubCategory } from '@pentacore/models';

interface ApiResponse<T> {
  data: T;
}

@Injectable({
  providedIn: 'root',
})
export class ShopCategoryApi {
  private http = inject(HttpClient);
  private base = 'categories';

  readonly categories = signal<Category[]>([]);
  readonly loading = signal(false);

  loadCategories(): Observable<Category[]> {
    this.loading.set(true);
    return this.http.get<ApiResponse<Category[]>>(this.base).pipe(
      map(res => res.data || (res as unknown as Category[]) || []),
      tap(cats => {
        this.categories.set(cats);
        this.loading.set(false);
      }),
      catchError(err => {
        console.error('[ShopCategoryApi] Failed to load categories:', err);
        this.loading.set(false);
        return of([]);
      })
    );
  }

  getCategories(): Observable<Category[]> {
    if (this.categories().length > 0) {
      return of(this.categories());
    }
    return this.loadCategories();
  }

  getSubCategories(categoryId: number): Observable<SubCategory[]> {
    return this.http
      .get<ApiResponse<SubCategory[]>>(`${this.base}/${categoryId}/sub-categories`)
      .pipe(
        map(res => res.data || (res as unknown as SubCategory[]))
      );
  }
}

