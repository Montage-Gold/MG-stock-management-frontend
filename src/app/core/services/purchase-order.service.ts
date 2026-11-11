import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  PurchaseOrder,
  PurchaseOrderFilters,
  PurchaseOrderLite,
  PurchaseOrderRequest,
  ReceptionRequest,
} from '../models/po.models';
import { PageResponse } from '../models/product.models';
import { appEnv } from '../config/env';
import { toParams } from '../http/params';

/** Bons de commande (CDC 3.7). */
@Injectable({ providedIn: 'root' })
export class PurchaseOrderService {
  private http = inject(HttpClient);

  private readonly apiUrl = `${appEnv.apiUrl}/purchase-orders`;

  findAll(
    filters: PurchaseOrderFilters,
    page: number,
    size: number,
  ): Observable<PageResponse<PurchaseOrder>> {
    return this.http.get<PageResponse<PurchaseOrder>>(this.apiUrl, {
      params: toParams({ ...filters, page, size }),
    });
  }

  lite(): Observable<PurchaseOrderLite[]> {
    return this.http.get<PurchaseOrderLite[]>(`${this.apiUrl}/lite`);
  }

  findById(id: number): Observable<PurchaseOrder> {
    return this.http.get<PurchaseOrder>(`${this.apiUrl}/${id}`);
  }

  create(request: PurchaseOrderRequest): Observable<PurchaseOrder> {
    return this.http.post<PurchaseOrder>(this.apiUrl, request);
  }

  update(id: number, request: PurchaseOrderRequest): Observable<PurchaseOrder> {
    return this.http.put<PurchaseOrder>(`${this.apiUrl}/${id}`, request);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  submit(id: number): Observable<PurchaseOrder> {
    return this.http.post<PurchaseOrder>(`${this.apiUrl}/${id}/submit`, {});
  }

  approve(id: number): Observable<PurchaseOrder> {
    return this.http.post<PurchaseOrder>(`${this.apiUrl}/${id}/approve`, {});
  }

  reject(id: number, reason: string): Observable<PurchaseOrder> {
    return this.http.post<PurchaseOrder>(`${this.apiUrl}/${id}/reject`, { reason });
  }

  send(id: number): Observable<PurchaseOrder> {
    return this.http.post<PurchaseOrder>(`${this.apiUrl}/${id}/send`, {});
  }

  receive(id: number, request: ReceptionRequest): Observable<PurchaseOrder> {
    return this.http.post<PurchaseOrder>(`${this.apiUrl}/${id}/receive`, request);
  }

  close(id: number, reason?: string): Observable<PurchaseOrder> {
    return this.http.post<PurchaseOrder>(`${this.apiUrl}/${id}/close`, reason ? { reason } : {});
  }

  cancel(id: number, reason: string): Observable<PurchaseOrder> {
    return this.http.post<PurchaseOrder>(`${this.apiUrl}/${id}/cancel`, { reason });
  }

  exportExcel(id: number): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/${id}/export`, { responseType: 'blob' });
  }
}
