export interface NotificationDto {
  id: number;
  userId: string;
  title: string;
  content: string;
  actionUrl: string | null;
  notificationType: string | null;
  isRead: boolean;
  createdAt: string;
}
