import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';
import { io, Socket } from 'socket.io-client';
import { firstValueFrom } from 'rxjs';
import { AppNotification } from '../models/notification.model';
import { AuthService } from './auth.service';
import { NotificationApiService } from './notification-api.service';

@Injectable({
  providedIn: 'root',
})
export class RealtimeService {
  private readonly auth = inject(AuthService);
  private readonly api = inject(NotificationApiService);
  private readonly destroyRef = inject(DestroyRef);

  private socket: Socket | null = null;

  readonly notifications = signal<AppNotification[]>([]);
  readonly unreadCount = signal(0);
  readonly connected = signal(false);
  readonly loading = signal(false);

  readonly hasUnread = computed(() => this.unreadCount() > 0);

  constructor() {
    effect(() => {
      const token = this.auth.accessToken();

      if (!token) {
        this.disconnect();
        this.notifications.set([]);
        this.unreadCount.set(0);
        return;
      }

      void this.connect();
    });

    this.destroyRef.onDestroy(() => this.disconnect());
  }

  refresh(): void {
    if (!this.auth.isAuthenticated()) {
      return;
    }

    this.loading.set(true);

    this.api.list(undefined, 20).subscribe({
      next: (response) => {
        this.notifications.set(response.data);
        this.unreadCount.set(response.meta.unreadCount);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }

  markRead(notification: AppNotification): void {
    if (notification.readAt) {
      return;
    }

    this.api.markRead(notification.id).subscribe({
      next: () => {
        this.notifications.update((items) =>
          items.map((item) =>
            item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item,
          ),
        );
        this.unreadCount.update((count) => Math.max(0, count - 1));
      },
      error: () => undefined,
    });
  }

  markAllRead(): void {
    this.api.markAllRead().subscribe({
      next: () => {
        const now = new Date().toISOString();
        this.notifications.update((items) =>
          items.map((item) => (item.readAt ? item : { ...item, readAt: now })),
        );
        this.unreadCount.set(0);
      },
      error: () => undefined,
    });
  }

  private async connect(): Promise<void> {
    if (typeof window === 'undefined') {
      return;
    }

    this.disconnect();
    this.refresh();

    this.socket = io({
      path: '/socket.io',
      transports: ['websocket', 'polling'],
      reconnection: true,
      reconnectionAttempts: 5,
      reconnectionDelay: 2000,
      auth: (callback) => {
        firstValueFrom(this.api.ticket())
          .then((response) => callback({ token: response.data.ticket }))
          .catch(() => callback({ token: '' }));
      },
    });

    this.socket.on('connect', () => this.connected.set(true));
    this.socket.on('disconnect', () => this.connected.set(false));
    this.socket.on('connect_error', () => this.connected.set(false));
    this.socket.on('notification.created', (notification: AppNotification) => {
      this.notifications.update((items) => {
        if (items.some((item) => item.id === notification.id)) {
          return items;
        }

        return [notification, ...items].slice(0, 30);
      });
      this.unreadCount.update((count) => count + 1);
    });
  }

  private disconnect(): void {
    if (this.socket) {
      this.socket.removeAllListeners();
      this.socket.disconnect();
      this.socket = null;
    }

    this.connected.set(false);
  }
}
