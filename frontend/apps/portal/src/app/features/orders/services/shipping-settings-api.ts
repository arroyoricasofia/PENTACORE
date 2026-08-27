import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { map, Observable } from 'rxjs';
import {
  ShippingZoneDto,
  ShippingZoneIndexResponse,
  ShippingFeeCalculationResult,
  AssignedCityZoneDto,
} from '@pentacore/models';
import {
  ShippingZoneIndexParams,
  ShippingZoneCreateRequest,
  ShippingZoneUpdateRequest,
  ShippingZoneRateItem,
  ShippingFeeCalculateParams,
} from '@pentacore/validators';
import { createParams } from '../../../shared/utils/create-params';

@Injectable({
  providedIn: 'root',
})
export class ShippingSettingsApiService {
  private http = inject(HttpClient);
  private base = 'shipping-zones';

  getShippingZones(params?: ShippingZoneIndexParams): Observable<ShippingZoneIndexResponse> {
    const httpParams = createParams(params);
    return this.http.get<ShippingZoneIndexResponse>(this.base, { params: httpParams });
  }

  getAssignedCities(): Observable<AssignedCityZoneDto[]> {
    return this.http.get<AssignedCityZoneDto[]>(`${this.base}/assigned-cities`);
  }

  getShippingZoneById(id: number): Observable<ShippingZoneDto> {
    return this.http.get<ShippingZoneDto>(`${this.base}/${id}`);
  }

  createShippingZone(dto: ShippingZoneCreateRequest): Observable<ShippingZoneDto> {
    return this.http.post<ShippingZoneDto>(this.base, dto);
  }

  updateShippingZone(id: number, dto: ShippingZoneUpdateRequest): Observable<ShippingZoneDto> {
    return this.http.put<ShippingZoneDto>(`${this.base}/${id}`, dto);
  }

  deleteShippingZone(id: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}`);
  }

  assignCities(id: number, cityCodes: string[]): Observable<ShippingZoneDto> {
    return this.http.post<ShippingZoneDto>(`${this.base}/${id}/cities`, { cityCodes });
  }

  setCities(id: number, cityCodes: string[]): Observable<ShippingZoneDto> {
    return this.http.put<ShippingZoneDto>(`${this.base}/${id}/cities`, { cityCodes });
  }

  removeCity(id: number, cityCode: string): Observable<void> {
    return this.http.delete<void>(`${this.base}/${id}/cities/${cityCode}`);
  }

  updateRates(id: number, rates: ShippingZoneRateItem[]): Observable<ShippingZoneDto> {
    return this.http.put<ShippingZoneDto>(`${this.base}/${id}/rates`, { rates });
  }

  calculateFee(dto: ShippingFeeCalculateParams): Observable<ShippingFeeCalculationResult> {
    return this.http
      .post<{ data: ShippingFeeCalculationResult } | ShippingFeeCalculationResult>(
        'shipping/calculate',
        dto
      )
      .pipe(map((res) => ('data' in res ? res.data : res)));
  }
}
