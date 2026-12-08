import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { NotificationListResponse, RealtimeTicketResponse } from '../models/notification.model';

@Injectable({
  providedIn: 'root',
})
export class NotificationApiService {
  private readonly http = inject(HttpClient);
  private readonly realtimeUrl = `${environment.apiUrl}/realtime`;

  ticket(): Observable<RealtimeTicketResponse> {
    return this.http.post<RealtimeTicketResponse>(`${this.realtimeUrl}/ticket`, {});
  }

  list(cursor?: string, limit = 20): Observable<NotificationListResponse> {
    let params = new HttpParams().set('limit', limit);

    if (cursor) {
      params = params.set('cursor', cursor);
    }

    return this.http.get<NotificationListResponse>(`${this.realtimeUrl}/notifications`, {
      params,
    });
  }

  unreadCount(): Observable<{ data: { unreadCount: number } }> {
    return this.http.get<{ data: { unreadCount: number } }>(
      `${this.realtimeUrl}/notifications/unread-count`,
    );
  }

  markRead(id: string): Observable<{ data: { updated: boolean } }> {
    return this.http.patch<{ data: { updated: boolean } }>(
      `${this.realtimeUrl}/notifications/${encodeURIComponent(id)}/read`,
      {},
    );
  }

  markAllRead(): Observable<{ data: { updated: number } }> {
    return this.http.post<{ data: { updated: number } }>(
      `${this.realtimeUrl}/notifications/read-all`,
      {},
    );
  }
}
