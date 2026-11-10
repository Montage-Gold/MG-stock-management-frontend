import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import {
  Permit,
  PermitRequest,
  StorageLocation,
  StorageLocationRequest,
} from '../models/reference-data.models';
import { ImportReport, PageResponse } from '../models/product.models';
import { appEnv } from '../config/env';
import { toParams } from '../http/params';

/** Lieux de stockage et permits : lecture pour tous, écriture ADMIN. */
@Injectable({ providedIn: 'root' })
export class ReferenceDataService {
  private http = inject(HttpClient);

  private readonly locationsUrl = `${appEnv.apiUrl}/storage-locations`;
  private readonly permitsUrl = `${appEnv.apiUrl}/permits`;

  // ---- Lieux de stockage

  locations(activeOnly = false): Observable<StorageLocation[]> {
    return this.http.get<StorageLocation[]>(this.locationsUrl, {
      params: toParams({ activeOnly }),
    });
  }

  createLocation(request: StorageLocationRequest): Observable<StorageLocation> {
    return this.http.post<StorageLocation>(this.locationsUrl, request);
  }

  updateLocation(id: number, request: StorageLocationRequest): Observable<StorageLocation> {
    return this.http.put<StorageLocation>(`${this.locationsUrl}/${id}`, request);
  }

  toggleLocation(id: number): Observable<StorageLocation> {
    return this.http.patch<StorageLocation>(`${this.locationsUrl}/${id}/toggle-active`, {});
  }

  // ---- Permits

  permits(search = '', page = 0, size = 20): Observable<PageResponse<Permit>> {
    return this.http.get<PageResponse<Permit>>(this.permitsUrl, {
      params: toParams({ search, page, size }),
    });
  }

  /** Liste simple pour les listes déroulantes (actifs uniquement par défaut). */
  permitList(activeOnly = true): Observable<Permit[]> {
    return this.http.get<Permit[]>(`${this.permitsUrl}/list`, {
      params: toParams({ activeOnly }),
    });
  }

  createPermit(request: PermitRequest): Observable<Permit> {
    return this.http.post<Permit>(this.permitsUrl, request);
  }

  updatePermit(id: number, request: PermitRequest): Observable<Permit> {
    return this.http.put<Permit>(`${this.permitsUrl}/${id}`, request);
  }

  togglePermit(id: number): Observable<Permit> {
    return this.http.patch<Permit>(`${this.permitsUrl}/${id}/toggle-active`, {});
  }

  deletePermit(id: number): Observable<void> {
    return this.http.delete<void>(`${this.permitsUrl}/${id}`);
  }

  importPermits(file: File): Observable<ImportReport> {
    const formData = new FormData();
    formData.append('file', file);
    return this.http.post<ImportReport>(`${this.permitsUrl}/import`, formData);
  }

  permitTemplate(): Observable<Blob> {
    return this.http.get(`${this.permitsUrl}/export/template`, { responseType: 'blob' });
  }
}
