import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  HistoricalReportCategory,
  HistoricalReportDecision,
  HistoricalReportListResponse,
  HistoricalReportPayload,
  HistoricalReportPriority,
  HistoricalReportResponse,
  HistoricalReportStatus,
} from '../models/historical-report.model';

export interface HistoricalReportFilters {
  status?: HistoricalReportStatus | 'all';
  category?: HistoricalReportCategory | 'all';
  priority?: HistoricalReportPriority | 'all';
  page?: number;
  limit?: number;
}

@Injectable({
  providedIn: 'root',
})
export class HistoricalReportApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/historical-reports`;

  list(
    scope: 'mine' | 'review',
    filters: HistoricalReportFilters = {},
  ): Observable<HistoricalReportListResponse> {
    let params = new HttpParams()
      .set('scope', scope)
      .set('page', filters.page ?? 1)
      .set('limit', filters.limit ?? 20);

    if (filters.status && filters.status !== 'all') {
      params = params.set('status', filters.status);
    }

    if (filters.category && filters.category !== 'all') {
      params = params.set('category', filters.category);
    }

    if (filters.priority && filters.priority !== 'all') {
      params = params.set('priority', filters.priority);
    }

    return this.http.get<HistoricalReportListResponse>(this.baseUrl, { params });
  }

  get(id: string): Observable<HistoricalReportResponse> {
    return this.http.get<HistoricalReportResponse>(`${this.baseUrl}/${id}`);
  }

  create(payload: HistoricalReportPayload): Observable<HistoricalReportResponse> {
    return this.http.post<HistoricalReportResponse>(this.baseUrl, payload);
  }

  update(
    id: string,
    payload: HistoricalReportPayload,
    version: number,
  ): Observable<HistoricalReportResponse> {
    return this.http.patch<HistoricalReportResponse>(`${this.baseUrl}/${id}`, payload, {
      headers: this.versionHeaders(version),
    });
  }

  review(
    id: string,
    decision: HistoricalReportDecision,
    comment: string,
    version: number,
  ): Observable<HistoricalReportResponse> {
    return this.http.post<HistoricalReportResponse>(
      `${this.baseUrl}/${id}/review`,
      { decision, comment },
      { headers: this.versionHeaders(version) },
    );
  }

  private versionHeaders(version: number): HttpHeaders {
    return new HttpHeaders({ 'If-Match': `"${version}"` });
  }
}
