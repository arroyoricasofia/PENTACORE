import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Country, Psgc, PsgcCityMunicipality } from '@pentacore/models';
import { Observable, map, shareReplay } from 'rxjs';

@Injectable({
  providedIn: 'root',
})
export class AddressApiService {
  private http = inject(HttpClient);

  private countriesCache$?: Observable<Country[]>;
  private provincesCache$?: Observable<Psgc[]>;
  private allCitiesCache$?: Observable<PsgcCityMunicipality[]>;
  private cityByProvinceCache = new Map<string, Observable<PsgcCityMunicipality[]>>();

  getCountries(): Observable<Country[]> {
    if (!this.countriesCache$) {
      this.countriesCache$ = this.http
        .get<unknown>('address/countries')
        .pipe(
          map(res => (Array.isArray(res) ? (res as Country[]) : ((res as { data: Country[] })?.data ?? []))),
          shareReplay(1)
        );
    }
    return this.countriesCache$;
  }

  getProvinces(): Observable<Psgc[]> {
    if (!this.provincesCache$) {
      this.provincesCache$ = this.http
        .get<unknown>('address/provinces')
        .pipe(
          map(res => (Array.isArray(res) ? (res as Psgc[]) : ((res as { data: Psgc[] })?.data ?? []))),
          shareReplay(1)
        );
    }
    return this.provincesCache$;
  }

  getCitiesMunicipalities(provinceCode?: string): Observable<PsgcCityMunicipality[]> {
    if (!provinceCode) {
      if (!this.allCitiesCache$) {
        this.allCitiesCache$ = this.http
          .get<unknown>('address/cities-municipalities')
          .pipe(
            map(res =>
              Array.isArray(res)
                ? (res as PsgcCityMunicipality[])
                : ((res as { data: PsgcCityMunicipality[] })?.data ?? [])
            ),
            shareReplay(1)
          );
      }
      return this.allCitiesCache$;
    }

    if (!this.cityByProvinceCache.has(provinceCode)) {
      const cache$ = this.http
        .get<unknown>(`address/cities-municipalities?provinceCode=${provinceCode}`)
        .pipe(
          map(res =>
            Array.isArray(res)
              ? (res as PsgcCityMunicipality[])
              : ((res as { data: PsgcCityMunicipality[] })?.data ?? [])
          ),
          shareReplay(1)
        );
      this.cityByProvinceCache.set(provinceCode, cache$);
    }

    return this.cityByProvinceCache.get(provinceCode)!;
  }
}
