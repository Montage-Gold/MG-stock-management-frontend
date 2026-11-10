import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  ImportReport,
  PageResponse,
  Product,
  ProductFilters,
  ProductLite,
  ProductRequest,
} from '../models/product.models';
import { appEnv } from '../config/env';
import { toParams } from '../http/params';

@Injectable({ providedIn: 'root' })
export class ProductService {
  private http = inject(HttpClient);

  private readonly apiUrl = `${appEnv.apiUrl}/products`;

  findAll(
    filters: ProductFilters = {},
    page = 0,
    size = 20,
    sortBy = 'name',
    sortDir = 'asc',
  ): Observable<PageResponse<Product>> {
    const params = toParams({ ...filters, page, size, sortBy, sortDir });
    return this.http.get<PageResponse<Product>>(this.apiUrl, { params });
  }

  findById(id: number): Observable<Product> {
    return this.http.get<Product>(`${this.apiUrl}/${id}`);
  }

  /** Liste allégée non paginée pour les listes déroulantes. */
  findLite(): Observable<ProductLite[]> {
    return this.http.get<ProductLite[]>(`${this.apiUrl}/lite`);
  }

  /** Recherche avec suggestions (référence, nom, description, catégorie), stock par lieu inclus. */
  suggest(query: string): Observable<ProductLite[]> {
    return this.http.get<ProductLite[]>(`${this.apiUrl}/suggest`, {
      params: toParams({ q: query }),
    });
  }

  /** Aperçu de la prochaine référence de la catégorie (attribuée à l'enregistrement). */
  nextReference(categoryId: number): Observable<{ reference: string }> {
    return this.http.get<{ reference: string }>(`${this.apiUrl}/next-reference`, {
      params: toParams({ categoryId }),
    });
  }

  create(request: ProductRequest): Observable<Product> {
    return this.http.post<Product>(this.apiUrl, request);
  }

  update(id: number, request: ProductRequest): Observable<Product> {
    return this.http.put<Product>(`${this.apiUrl}/${id}`, request);
  }

  delete(id: number): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${id}`);
  }

  importExcel(file: File): Observable<ImportReport> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<ImportReport>(`${this.apiUrl}/import`, formData);
  }

  exportTemplate(): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/export/template`, { responseType: 'blob' });
  }

  /** Export Excel de la liste, avec les mêmes filtres que l'écran. */
  exportExcel(filters: ProductFilters = {}): Observable<Blob> {
    return this.http.get(`${this.apiUrl}/export`, {
      params: toParams({ ...filters }),
      responseType: 'blob',
    });
  }
}
