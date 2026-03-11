import { inject, Injectable } from '@angular/core';
import {HttpClient} from '@angular/common/http';
import {City, Country, Province} from '@pentacore/models';
import {Observable} from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class AddressApiService {
  private http = inject(HttpClient);
  private base = 'address';

  getCountries(): Observable<Country[]> {
    return this.http.get<Country[]>(`${this.base}/countries`);
  }

  getCities(countryId: number): Observable<City[]> {
    return this.http.get<City[]>(`${this.base}/cities/${countryId}`);
  }

  getProvinces(cityId: number): Observable<Province[]> {
    return this.http.get<Province[]>(`${this.base}/provinces/${cityId}`);
  }
}
