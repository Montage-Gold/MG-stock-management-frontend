import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ReportFilters, ReportSummary } from '../models/report.models';
import { PageResponse } from '../models/product.models';
import { StockMovement } from '../models/movement.models';
import { appEnv } from '../config/env';
import { toParams } from '../http/params';

/** Reporting (CDC 3.6) : totaux, synthèses et export Excel du rapport filtré. */
@Injectable({ providedIn: 'root' })
export class ReportService {
  private http = inject(HttpClient);

  private readonly apiUrl = `${appEnv.apiUrl}/reporting`;

  summary(filters: ReportFilters): Observable<ReportSummary> {
    return this.http.get<ReportSummary>(`${this.apiUrl}/summary`, { params: params(filters) });
  }

  /** Mouvements du rapport, via l'historique (mêmes filtres => mêmes totaux). */
  movements(
    filters: ReportFilters,
    page: number,
    size: number,
  ): Observable<PageResponse<StockMovement>> {
    return this.http.get<PageResponse<StockMovement>>(`${appEnv.apiUrl}/movements`, {
      params: params(filters).set('page', page).set('size', size),
    });
  }

  exportExcel(filters: ReportFilters): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/export`, {
      params: params(filters),
      responseType: 'blob',
    });
  }
}

/** Paramètres HTTP communs au reporting et à l'historique des mouvements. */
export function params(filters: ReportFilters) {
  return toParams({
    from: filters.from,
    to: filters.to,
    permitId: filters.permitIds ?? [],
    purchaseOrderId: filters.purchaseOrderIds ?? [],
    productId: filters.productId,
    categoryId: filters.categoryId,
    storageLocationId: filters.storageLocationId,
    type: filters.type,
  });
}
