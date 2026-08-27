import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { CategoriesIndexParamsRaw, CategoryCreateRequest } from '@pentacore/validators';
import { Category, ItemClass, ProductUnit, SubCategory, Variation } from '@pentacore/models';
import { Observable } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';

@Injectable({
  providedIn: 'root',
})
export class CategoriesApiService {
  private http = inject(HttpClient);
  private base = 'categories';

  // ─── Categories ───────────────────────────────────────────────────────────
  getAll(params?: CategoriesIndexParamsRaw): Observable<Category[]> {
    const httpParams = createParams(params);
    return this.http.get<Category[]>(this.base, { params: httpParams });
  }

  get(id: number | string): Observable<Category> {
    return this.http.get<Category>(`${this.base}/${id}`);
  }

  create(dto: CategoryCreateRequest): Observable<Category> {
    return this.http.post<Category>(this.base, dto);
  }

  updateName(id: number, name: string): Observable<Category> {
    return this.http.patch<Category>(`${this.base}/${id}/update-name`, { name });
  }

  updateUnit(id: number, dto: ProductUnit): Observable<{ measurement: ProductUnit }> {
    return this.http.patch<{ measurement: ProductUnit }>(`${this.base}/${id}/update-unit`, {
      measurement: dto,
    });
  }

  updateItemClass(id: number, itemClass: ItemClass): Observable<{ itemClass: ItemClass }> {
    return this.http.patch<{ itemClass: ItemClass }>(`${this.base}/${id}/update-item-class`, {
      itemClass,
    });
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  restore(id: number): Observable<void> {
    return this.http.patch<void>(`${this.base}/${id}/restore`, null);
  }

  // ─── Sub-Categories ───────────────────────────────────────────────────────

  getSubCategories(categoryId: number): Observable<SubCategory[]> {
    return this.http.get<SubCategory[]>(`${this.base}/${categoryId}/sub-categories`);
  }

  getVariations(categoryId: number, subCategoryId?: number | null): Observable<Variation[]> {
    const params = createParams({
      sub_category: subCategoryId ?? undefined,
    });
    return this.http.get<Variation[]>(`${this.base}/${categoryId}/variations`, { params });
  }

  createSubCategory(categoryId: number, name: string): Observable<SubCategory> {
    return this.http.post<SubCategory>(`${this.base}/${categoryId}/sub-categories`, { name });
  }

  updateSubCategory(categoryId: number, id: number, name: string): Observable<SubCategory> {
    return this.http.patch<SubCategory>(`${this.base}/${categoryId}/sub-categories/${id}`, {
      name,
    });
  }

  deleteSubCategory(categoryId: number, id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${categoryId}/sub-categories/${id}`);
  }
}
