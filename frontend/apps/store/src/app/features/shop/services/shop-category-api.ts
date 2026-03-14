import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable, map } from 'rxjs';
import { Category, SubCategory } from '@pentacore/models';

@Injectable({
  providedIn: 'root',
})
export class ShopCategoryApi {
  private http = inject(HttpClient);
  private base = 'categories';
  
  getCategories(): Observable<Category[]> {
    return this.http.get<Category[]>(this.base);
  }

  getSubCategories(categoryId: number): Observable<SubCategory[]> {
    return this.http.get<{ data: SubCategory[] }>(`${this.base}/${categoryId}/sub-categories`).pipe(
      map(res => res.data)
    );
  }
}
