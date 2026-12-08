import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { QrRotateResponse } from '../models/adventure.model';

@Injectable({
  providedIn: 'root',
})
export class QrAdminApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/admin/locations`;

  /**
   * Genera o reimprime el QR estable del lugar. Reimprimir no invalida las
   * copias que ya están colocadas.
   */
  generateQr(locationId: string, format: 'svg' | 'png' = 'svg'): Observable<QrRotateResponse> {
    const params = new HttpParams().set('format', format);

    return this.http.post<QrRotateResponse>(
      `${this.baseUrl}/${encodeURIComponent(locationId)}/qr`,
      {},
      { params },
    );
  }

  /**
   * Invalida el QR vigente y genera la siguiente versión. Solo debe usarse
   * cuando se quiere romper todas las copias impresas.
   */
  rotateQr(locationId: string, format: 'svg' | 'png' = 'svg'): Observable<QrRotateResponse> {
    const params = new HttpParams().set('format', format);

    return this.http.post<QrRotateResponse>(
      `${this.baseUrl}/${encodeURIComponent(locationId)}/qr/rotate`,
      {},
      { params },
    );
  }
}
