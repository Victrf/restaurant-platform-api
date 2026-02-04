import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { NotificationType } from '@prisma/client';
import { OrderGateway } from '../order/order.gateway';

@Injectable()
export class NotificationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orderGateway: OrderGateway,
  ) {}

  async notifyUser(input: {
    userId: string;
    type: NotificationType;
    title: string;
    message: string;
    orderId?: string;
  }) {
    const notification = await this.prisma.notification.create({
      data: {
        userId: input.userId,
        type: input.type,
        title: input.title,
        message: input.message,
        orderId: input.orderId,
      },
    });

    // 🔔 REAL-TIME PUSH
    this.orderGateway.emitUserNotification(input.userId, notification);

    return notification;
  }

  async listUserNotifications(params: {
    userId: string;
    page: number;
    pageSize: number;
  }) {
    const { userId, page, pageSize } = params;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.notification.count({
        where: { userId },
      }),
    ]);

    return {
      data: items,
      meta: {
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  async getUserNotifications(userId: string, page = 1, pageSize = 20) {
    const [items, total] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          order: true,
        },
      }),
      this.prisma.notification.count({
        where: { userId },
      }),
    ]);

    return {
      data: items,
      meta: {
        total,
        page,
        pageSize,
        totalPages: Math.ceil(total / pageSize),
      },
    };
  }

  async getUnreadCount(userId: string) {
    return this.prisma.notification.count({
      where: {
        userId,
        isRead: false,
      },
    });
  }

  async markAsRead(userId: string, notificationId: string) {
    const notification = await this.prisma.notification.findFirst({
      where: {
        id: notificationId,
        userId,
      },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    if (notification.isRead) {
      return notification; // idempotent
    }

    return this.prisma.notification.update({
      where: { id: notificationId },
      data: { isRead: true },
    });
  }

  async markAllAsRead(userId: string) {
    return this.prisma.notification.updateMany({
      where: {
        userId,
        isRead: false,
      },
      data: {
        isRead: true,
      },
    });
  }

  async deleteNotification(userId: string, notificationId: string) {
    const notification = await this.prisma.notification.findFirst({
      where: {
        id: notificationId,
        userId,
      },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    await this.prisma.notification.delete({
      where: { id: notificationId },
    });

    return { success: true };
  }

  async getPreferences(userId: string) {
    return this.prisma.notificationPreference.upsert({
      where: { userId },
      update: {},
      create: { userId },
    });
  }

  async updatePreferences(
    userId: string,
    data: Partial<{
      order: boolean;
      marketing: boolean;
      system: boolean;
      muteUntil: Date | null;
    }>,
  ) {
    return this.prisma.notificationPreference.upsert({
      where: { userId },
      update: data,
      create: { userId, ...data },
    });
  }

  async getOrderEta(orderId: string, userId: string) {
    const order = await this.prisma.order.findFirst({
      where: {
        id: orderId,
        userId,
      },
      select: {
        status: true,
        estimatedReadyAt: true,
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    if (!order.estimatedReadyAt) {
      return {
        status: order.status,
        estimatedReadyAt: null,
        remainingMinutes: null,
        isLate: false,
        isAlmostReady: false,
      };
    }

    const now = new Date();
    const diffMs = order.estimatedReadyAt.getTime() - now.getTime();
    const remainingMinutes = Math.ceil(diffMs / 60000);

    return {
      status: order.status,
      estimatedReadyAt: order.estimatedReadyAt,
      remainingMinutes: Math.max(remainingMinutes, 0),
      isLate: diffMs < 0,
      isAlmostReady: diffMs > 0 && diffMs <= 5 * 60 * 1000, // <= 5 min
    };
  }
}
