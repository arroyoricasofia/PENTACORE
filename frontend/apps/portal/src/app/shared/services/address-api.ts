import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Psgc } from '@pentacore/models';
import { Observable } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class AddressApiService {
  private http = inject(HttpClient);
  private base = 'https://psgc.cloud/api/v2';

  getProvinces(): Observable<Psgc[]> {
    return this.http.get<Psgc[]>(`${this.base}/provinces`);
  }

  getCitiesMunicipalities(provinceCode: string): Observable<Psgc[]> {
    return this.http.get<Psgc[]>(`${this.base}/provinces/${provinceCode}/cities-municipalities`);
  }

  getBarangays(cityMunicipalityCode: string): Observable<Psgc[]> {
    return this.http.get<Psgc[]>(`${this.base}/cities-municipalities/${cityMunicipalityCode}/barangays`);
  }
}
