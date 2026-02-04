import { WebSocketGateway, WebSocketServer } from '@nestjs/websockets';
import { Server } from 'socket.io';
import { Order } from '@prisma/client';

@WebSocketGateway({
  cors: {
    origin: '*',
  },
})
export class OrderGateway {
  @WebSocketServer()
  server: Server;

  emitOrderUpdate(order: Order) {
    // Notify specific order
    this.server.to(`order:${order.id}`).emit('order.updated', order);

    // Notify restaurant dashboard
    this.server
      .to(`restaurant:${order.restaurantId}`)
      .emit('restaurant.order.updated', order);

    // Notify customer
    this.server.to(`user:${order.userId}`).emit('user.order.updated', order);
  }

  emitOrderTimelineUpdate(orderId: string, status: string, at: Date) {
    this.server.to(`order:${orderId}`).emit('order.timeline.updated', {
      status,
      at,
    });
  }

  emitOrderETA(order: {
    id: string;
    estimatedReadyAt: Date | null;
    preparationStartedAt: Date | null;
  }) {
    if (!order.estimatedReadyAt) return;

    this.server.to(`order:${order.id}`).emit('order.eta', {
      orderId: order.id,
      estimatedReadyAt: order.estimatedReadyAt,
      preparationStartedAt: order.preparationStartedAt,
    });
  }

  emitUserNotification(userId: string, notification: any) {
    this.server.to(`user:${userId}`).emit('notification.new', notification);
  }
}
