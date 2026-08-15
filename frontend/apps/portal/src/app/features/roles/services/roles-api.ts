import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { Role } from '@pentacore/models';

@Injectable({
  providedIn: 'root',
})
export class RolesApiService {
  private readonly http = inject(HttpClient);
  private readonly base = 'roles';

  getAll(): Observable<Role[]> {
    return this.http.get<Role[]>(this.base);
  }

  get(id: number): Observable<Role> {
    return this.http.get<Role>(`${this.base}/${id}`);
  }
  
  getNames(): Observable<{ id: number; roleName: string; slug: string }[]> {
    return this.http.get<{ id: number; roleName: string; slug: string }[]>('roles/names');
  }
}
