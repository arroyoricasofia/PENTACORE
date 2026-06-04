import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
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

  getCategories(): Observable<Category[]> {
    return this.http.get<ApiResponse<Category[]>>(this.base).pipe(
      // ✅
      map(res => res.data || (res as unknown as Category[]))
    );
  }

  getSubCategories(categoryId: number): Observable<SubCategory[]> {
    return this.http
      .get<ApiResponse<SubCategory[]>>(`${this.base}/${categoryId}/sub-categories`)
      .pipe(
        // ✅
        map(res => res.data || (res as unknown as SubCategory[]))
      );
  }
}
