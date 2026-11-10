import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { DashboardStats, RestockItem } from '../models/dashboard.models';
import { appEnv } from '../config/env';

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private http = inject(HttpClient);

  private readonly apiUrl = `${appEnv.apiUrl}/dashboard`;

  getStats(): Observable<DashboardStats> {
    return this.http.get<DashboardStats>(`${this.apiUrl}/stats`);
  }

  /** Liste de réapprovisionnement, triée par criticité. */
  getRestockList(): Observable<RestockItem[]> {
    return this.http.get<RestockItem[]>(`${this.apiUrl}/alerts`);
  }
}
