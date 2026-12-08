import { Injectable } from '@angular/core';

/**
 * Guarda el token del QR solo en memoria. No se escribe en la URL, en
 * sessionStorage ni en localStorage. El token no caduca en el cliente: el
 * servidor lo acepta hasta que el administrador invalide explícitamente el QR.
 */
@Injectable({
  providedIn: 'root',
})
export class CheckInSessionService {
  private readonly tokens = new Map<string, string>();

  set(locationId: string, token: string): void {
    if (!locationId || !token) {
      return;
    }

    this.tokens.set(locationId, token);
  }

  get(locationId: string): string | null {
    return this.tokens.get(locationId) ?? null;
  }

  has(locationId: string): boolean {
    return this.tokens.has(locationId);
  }

  consume(locationId: string): string | null {
    const token = this.get(locationId);
    this.tokens.delete(locationId);
    return token;
  }

  clear(locationId?: string): void {
    if (locationId) {
      this.tokens.delete(locationId);
      return;
    }

    this.tokens.clear();
  }
}
