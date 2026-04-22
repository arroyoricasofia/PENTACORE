import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Country, Psgc, PsgcCityMunicipality } from '@pentacore/models';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

@Injectable({
  providedIn: 'root',
})
export class AddressApiService {
  private http = inject(HttpClient);
  private base = 'https://psgc.cloud/api/v2';

  getCountries(): Observable<Country[]> {
    return this.http.get<Country[]>(`${environment.apiUrl}/address/countries`);
  }

  getProvinces(): Observable<Psgc[]> {
    return this.http.get<Psgc[]>(`${this.base}/provinces`);
  }

  getCitiesMunicipalities(provinceCode?: string): Observable<PsgcCityMunicipality[]> {
    const url = provinceCode
      ? `${this.base}/provinces/${provinceCode}/cities-municipalities`
      : `${this.base}/cities-municipalities`;
    return this.http.get<PsgcCityMunicipality[]>(url);
  }

  getBarangays(cityMunicipalityCode: string): Observable<Psgc[]> {
    return this.http.get<Psgc[]>(
      `${this.base}/cities-municipalities/${cityMunicipalityCode}/barangays`
    );
  }

  getRegions(): Observable<Psgc[]> {
    return this.http.get<Psgc[]>(`${this.base}/regions`);
  }

  getRegionProvinces(regionCode: string): Observable<Psgc[]> {
    return this.http.get<Psgc[]>(`${this.base}/regions/${regionCode}/provinces`);
  }

  getRegionCitiesMunicipalities(regionCode: string): Observable<PsgcCityMunicipality[]> {
    return this.http.get<PsgcCityMunicipality[]>(
      `${this.base}/regions/${regionCode}/cities-municipalities`
    );
  }
}
