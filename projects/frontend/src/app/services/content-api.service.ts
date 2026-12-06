import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  ContentDetailResponse,
  ContentListResponse,
  ContentProposalPayload,
  ContentProposalStatus,
  ContentReviewDecision,
  ContentTargetDetailResponse,
  ContentTargetsResponse,
} from '../models/content.model';

@Injectable({
  providedIn: 'root',
})
export class ContentApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/content`;

  list(
    scope: 'mine' | 'review',
    status?: ContentProposalStatus | 'all',
    page = 1,
    limit = 20,
  ): Observable<ContentListResponse> {
    let params = new HttpParams().set('scope', scope).set('page', page).set('limit', limit);

    if (status && status !== 'all') {
      params = params.set('status', status);
    }

    return this.http.get<ContentListResponse>(this.baseUrl, { params });
  }

  targets(q = ''): Observable<ContentTargetsResponse> {
    let params = new HttpParams();

    if (q.trim()) {
      params = params.set('q', q.trim());
    }

    return this.http.get<ContentTargetsResponse>(`${this.baseUrl}/targets`, { params });
  }

  target(id: string): Observable<ContentTargetDetailResponse> {
    return this.http.get<ContentTargetDetailResponse>(`${this.baseUrl}/targets/${id}`);
  }

  get(id: string): Observable<ContentDetailResponse> {
    return this.http.get<ContentDetailResponse>(`${this.baseUrl}/${id}`);
  }

  create(payload: ContentProposalPayload): Observable<ContentDetailResponse> {
    return this.http.post<ContentDetailResponse>(this.baseUrl, payload);
  }

  update(
    id: string,
    payload: ContentProposalPayload,
    version: number,
  ): Observable<ContentDetailResponse> {
    return this.http.patch<ContentDetailResponse>(`${this.baseUrl}/${id}`, payload, {
      headers: this.versionHeaders(version),
    });
  }

  submit(id: string, version: number): Observable<ContentDetailResponse> {
    return this.http.post<ContentDetailResponse>(
      `${this.baseUrl}/${id}/submit`,
      {},
      { headers: this.versionHeaders(version) },
    );
  }

  review(
    id: string,
    decision: ContentReviewDecision,
    comment: string,
    version: number,
  ): Observable<ContentDetailResponse> {
    return this.http.post<ContentDetailResponse>(
      `${this.baseUrl}/${id}/review`,
      { decision, comment },
      { headers: this.versionHeaders(version) },
    );
  }

  private versionHeaders(version: number): HttpHeaders {
    return new HttpHeaders({ 'If-Match': `"${version}"` });
  }
}
