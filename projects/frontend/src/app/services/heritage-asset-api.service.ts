import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  HeritageAssetListResponse,
  HeritageAssetResponse,
  HeritageAssetUpdatePayload,
  HeritageAssetVersionListResponse,
} from '../models/heritage-asset.model';

@Injectable({
  providedIn: 'root',
})
export class HeritageAssetApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/heritage-assets`;

  list(): Observable<HeritageAssetListResponse> {
    return this.http.get<HeritageAssetListResponse>(this.baseUrl);
  }

  get(id: string): Observable<HeritageAssetResponse> {
    return this.http.get<HeritageAssetResponse>(`${this.baseUrl}/${id}`);
  }

  update(
    id: string,
    payload: HeritageAssetUpdatePayload,
    version: number,
  ): Observable<HeritageAssetResponse> {
    return this.http.patch<HeritageAssetResponse>(`${this.baseUrl}/${id}`, payload, {
      headers: new HttpHeaders({ 'If-Match': `"${version}"` }),
    });
  }

  versions(id: string): Observable<HeritageAssetVersionListResponse> {
    return this.http.get<HeritageAssetVersionListResponse>(`${this.baseUrl}/${id}/versions`);
  }
}
