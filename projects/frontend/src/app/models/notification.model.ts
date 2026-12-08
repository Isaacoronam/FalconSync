export type NotificationType = 'report.created' | 'report.state_changed' | 'inspection.updated';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  link: string;
  metadata?: Record<string, unknown>;
  readAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationListMeta {
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
  unreadCount: number;
}

export interface NotificationListResponse {
  data: AppNotification[];
  meta: NotificationListMeta;
}

export interface RealtimeTicketResponse {
  data: {
    ticket: string;
    expiresIn: number;
  };
}
