import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  MovementAuthor,
  MovementFilters,
  StockMovement,
  StockMovementRequest,
} from '../models/movement.models';
import { PageResponse } from '../models/product.models';
import { appEnv } from '../config/env';
import { toParams } from '../http/params';

@Injectable({ providedIn: 'root' })
export class MovementService {
  private http = inject(HttpClient);

  private readonly apiUrl = `${appEnv.apiUrl}/movements`;

  findAll(
    filters: MovementFilters = {},
    page = 0,
    size = 20,
  ): Observable<PageResponse<StockMovement>> {
    return this.http.get<PageResponse<StockMovement>>(this.apiUrl, {
      params: toParams({ ...filters, page, size }),
    });
  }

  /** Auteurs de mouvements, pour le filtre « utilisateur ». */
  authors(): Observable<MovementAuthor[]> {
    return this.http.get<MovementAuthor[]>(`${this.apiUrl}/authors`);
  }

  record(request: StockMovementRequest): Observable<StockMovement> {
    return this.http.post<StockMovement>(this.apiUrl, request);
  }

  cancel(id: number, reason?: string): Observable<StockMovement> {
    return this.http.post<StockMovement>(`${this.apiUrl}/${id}/cancel`, reason ? { reason } : {});
  }

  exportExcel(filters: MovementFilters = {}): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/export`, {
      params: toParams({ ...filters }),
      responseType: 'blob',
    });
  }
}
