import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import {
  CreatePointSettingRequest,
  UpdatePointSettingRequest,
  PageRequest,
} from '@pentacore/validators';
import { Meta, PromotionStatus } from '@pentacore/models';
import { map, Observable } from 'rxjs';
import { createParams } from '../../../shared/utils/create-params';

export interface PointSettingRecord {
  id: number;
  category: string;
  baseRulePoints: number;
  baseRuleAmount: string;
  incrementalRulePoints: number;
  incrementalRuleAmount: string;
  status: PromotionStatus;
  createdAt: string | null;
  updatedAt: string | null;
}

interface PointSettingPageResponse {
  meta: Meta;
  data: PointSettingRecord[];
}

@Injectable({
  providedIn: 'root',
})
export class PointsSettingsApiService {
  private http = inject(HttpClient);
  private base = 'point-settings';

  getAll(params?: PageRequest): Observable<{ settings: PointSettingRecord[]; meta: Meta }> {
    const httpParams = createParams(params);
    return this.http
      .get<PointSettingPageResponse>(this.base, { params: httpParams })
      .pipe(map((res) => ({ settings: res.data, meta: res.meta })));
  }

  get(id: number): Observable<PointSettingRecord> {
    return this.http.get<PointSettingRecord>(`${this.base}/${id}`);
  }

  create(dto: CreatePointSettingRequest): Observable<PointSettingRecord> {
    return this.http.post<PointSettingRecord>(this.base, dto);
  }

  update(id: number, dto: UpdatePointSettingRequest): Observable<PointSettingRecord> {
    return this.http.patch<PointSettingRecord>(`${this.base}/${id}`, dto);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  toggleStatus(id: number): Observable<PointSettingRecord> {
    return this.http.patch<PointSettingRecord>(`${this.base}/${id}/toggle-status`, {});
  }
}
