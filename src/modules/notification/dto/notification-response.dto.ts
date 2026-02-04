import { NotificationType } from '@prisma/client';

export class NotificationResponseDto {
  id: string;
  title: string;
  message: string;
  type: NotificationType;
  orderId?: string;
  isRead: boolean;
  createdAt: Date;
}
