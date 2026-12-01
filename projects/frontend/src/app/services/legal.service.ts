import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  LegalAcceptPayload,
  LegalAcceptResponse,
  LegalConsentDocument,
  LegalDocument,
  LegalDocumentResponse,
  LegalDocumentsResponse,
  LegalStatus,
  LegalStatusResponse,
} from '../models/legal.model';

export interface PendingConsent {
  ticket: string;
  email: string;
  documents: LegalConsentDocument[];
  expiresAt: number;
}

@Injectable({
  providedIn: 'root',
})
export class LegalService {
  private readonly http = inject(HttpClient);
  private readonly legalUrl = `${environment.apiUrl}/legal`;

  private readonly statusState = signal<LegalStatus | null>(null);
  private readonly pendingConsentState = signal<PendingConsent | null>(null);

  readonly status = this.statusState.asReadonly();
  readonly pendingConsent = this.pendingConsentState.asReadonly();
  readonly reconsentRequired = computed(
    () => this.statusState()?.reconsentRequired === true,
  );

  documents(): Observable<LegalDocumentsResponse> {
    return this.http.get<LegalDocumentsResponse>(`${this.legalUrl}/documents`);
  }

  document(slug: string): Observable<LegalDocumentResponse> {
    return this.http.get<LegalDocumentResponse>(
      `${this.legalUrl}/documents/${encodeURIComponent(slug)}`,
    );
  }

  statusForCurrentUser(): Observable<LegalStatusResponse> {
    return this.http
      .get<LegalStatusResponse>(`${this.legalUrl}/status`)
      .pipe(tap((response) => this.statusState.set(response.data.legal)));
  }

  refreshStatus(): Observable<LegalStatusResponse> {
    return this.statusForCurrentUser();
  }

  clearStatus(): void {
    this.statusState.set(null);
  }

  accept(payload: LegalAcceptPayload): Observable<LegalAcceptResponse> {
    return this.http
      .post<LegalAcceptResponse>(`${this.legalUrl}/accept`, payload, {
        withCredentials: true,
      })
      .pipe(tap((response) => this.statusState.set(response.data.legal)));
  }

  setPendingConsent(pending: PendingConsent | null): void {
    this.pendingConsentState.set(pending);
  }

  clearPendingConsent(): void {
    this.pendingConsentState.set(null);
  }

  currentDocument(
    documents: LegalConsentDocument[],
    slug: 'terminos' | 'privacidad',
  ): LegalConsentDocument | null {
    return documents.find((document) => document.slug === slug) ?? null;
  }
}

export type { LegalDocument };
