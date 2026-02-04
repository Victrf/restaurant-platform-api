import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../../prisma/prisma.service';
import { CreateOrderDto } from './dto/create-order.dto';

import {
  OrderStatus,
  PaymentStatus,
  Prisma,
  NotificationType,
} from '@prisma/client';

import { ORDER_STATUS_TRANSITIONS } from './order-status.rules';
import {
  DEFAULT_PREP_TIME_MINUTES,
  PER_ORDER_QUEUE_DELAY_MINUTES,
} from './order-eta.rules';

import { OrderGateway } from './order.gateway';
import { NotificationService } from '../notification/notification.service';

@Injectable()
export class OrderService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly orderGateway: OrderGateway,
    private readonly notificationService: NotificationService,
  ) {}

  async createOrder(restaurantId: string, dto: CreateOrderDto) {
    return this.prisma.$transaction(async (tx) => {
      let totalAmount = 0;

      const order = await tx.order.create({
        data: {
          restaurantId,
          userId: dto.userId,
          status: OrderStatus.CREATED,
          totalAmount: 0,
        },
      });

      for (const item of dto.items) {
        const menuItem = await tx.menuItem.findFirst({
          where: {
            id: item.menuItemId,
            restaurantId,
            isActive: true,
          },
        });

        if (!menuItem) {
          throw new NotFoundException(
            'Menu item not found for this restaurant',
          );
        }

        let price = 0;

        if (item.variantId) {
          const variant = await tx.menuVariant.findFirst({
            where: {
              id: item.variantId,
              menuItemId: menuItem.id,
            },
          });

          if (!variant) {
            throw new NotFoundException('Invalid menu variant');
          }

          price = variant.price.toNumber();
        }

        totalAmount += price * item.quantity;

        await tx.orderItem.create({
          data: {
            orderId: order.id,
            menuItemId: menuItem.id,
            variantId: item.variantId,
            quantity: item.quantity,
            price,
          },
        });
      }

      await tx.order.update({
        where: { id: order.id },
        data: { totalAmount },
      });

      return order;
    });
  }

  async getOrder(restaurantId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: {
        id: orderId,
        restaurantId,
      },
      include: {
        items: {
          include: {
            menuItem: true,
            variant: true,
            addons: {
              include: { addon: true },
            },
          },
        },
        history: true,
        payment: true,
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return order;
  }

  async updateOrderStatus(
    restaurantId: string,
    orderId: string,
    nextStatus: OrderStatus,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { id: orderId, restaurantId },
      });

      if (!order) {
        throw new NotFoundException('Order not found');
      }

      if (
        order.status === OrderStatus.COMPLETED ||
        order.status === OrderStatus.CANCELLED
      ) {
        throw new BadRequestException(
          `Order is already ${order.status} and cannot be changed`,
        );
      }

      // 🔒 Must be paid before kitchen starts
      if (
        nextStatus === OrderStatus.PREPARING &&
        order.status !== OrderStatus.PAID
      ) {
        throw new BadRequestException(
          'Order must be paid before preparation can start',
        );
      }

      const allowedNext = ORDER_STATUS_TRANSITIONS[order.status];

      if (!allowedNext.includes(nextStatus)) {
        throw new BadRequestException(
          `Cannot change order status from ${order.status} to ${nextStatus}`,
        );
      }

      // ✅ Only READY orders can be completed
      if (
        nextStatus === OrderStatus.COMPLETED &&
        order.status !== OrderStatus.READY
      ) {
        throw new BadRequestException(
          'Order must be READY before it can be completed',
        );
      }

      // ⏱️ ETA logic
      const PREPARATION_MINUTES = 15;

      const updateData: Prisma.OrderUpdateInput = {
        status: nextStatus,
      };

      // ▶️ When preparation starts → estimate ETA
      if (nextStatus === OrderStatus.PREPARING) {
        const now = new Date();

        const activeKitchenOrders = await tx.order.count({
          where: {
            restaurantId,
            status: OrderStatus.PREPARING,
          },
        });

        const estimatedMinutes =
          PREPARATION_MINUTES * (activeKitchenOrders + 1);

        updateData.preparationStartedAt = now;
        updateData.estimatedReadyAt = new Date(
          now.getTime() + estimatedMinutes * 60 * 1000,
        );
      }

      // ✅ When order is READY → lock ETA
      if (nextStatus === OrderStatus.READY) {
        updateData.estimatedReadyAt = new Date();
      }

      const updated = await tx.order.update({
        where: { id: order.id },
        data: updateData,
      });

      // 🔔 realtime updates
      this.orderGateway.emitOrderUpdate(updated);

      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          status: nextStatus,
        },
      });

      await this.notificationService.notifyUser({
        userId: order.userId,
        orderId: order.id,
        type:
          nextStatus === OrderStatus.PAID
            ? NotificationType.ORDER_PAID
            : nextStatus === OrderStatus.PREPARING
              ? NotificationType.ORDER_PREPARING
              : nextStatus === OrderStatus.READY
                ? NotificationType.ORDER_READY
                : nextStatus === OrderStatus.COMPLETED
                  ? NotificationType.ORDER_COMPLETED
                  : NotificationType.ORDER_CANCELLED,
        title: 'Order Update',
        message: `Your order is now ${nextStatus}`,
      });

      this.orderGateway.emitOrderTimelineUpdate(
        order.id,
        nextStatus,
        new Date(),
      );

      return updated;
    });
  }

  async cancelOrder(restaurantId: string, orderId: string) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findFirst({
        where: { id: orderId, restaurantId },
      });

      if (!order) {
        throw new NotFoundException('Order not found');
      }

      if (order.status === OrderStatus.CANCELLED) {
        throw new BadRequestException('Order already cancelled');
      }

      if (
        order.status === OrderStatus.PREPARING ||
        order.status === OrderStatus.READY ||
        order.status === OrderStatus.COMPLETED
      ) {
        throw new BadRequestException(
          'Order cannot be cancelled once preparation has started',
        );
      }

      // 💰 Refund if already paid
      if (order.status === OrderStatus.PAID) {
        const payment = await tx.payment.findUnique({
          where: { orderId },
        });

        if (!payment) {
          throw new BadRequestException('Payment record not found');
        }

        await tx.payment.update({
          where: { id: payment.id },
          data: { status: PaymentStatus.REFUNDED },
        });
      }

      const cancelledOrder = await tx.order.update({
        where: { id: order.id },
        data: { status: OrderStatus.CANCELLED },
      });

      // ✅ Existing full-order broadcast
      this.orderGateway.emitOrderUpdate(cancelledOrder);

      // ✅ Status history
      await tx.orderStatusHistory.create({
        data: {
          orderId: order.id,
          status: OrderStatus.CANCELLED,
        },
      });

      await this.notificationService.notifyUser({
        userId: order.userId,
        orderId: order.id,
        type: NotificationType.ORDER_CANCELLED,
        title: 'Order Cancelled',
        message: 'Your order has been cancelled',
      });

      // 🟢 ADD THIS LINE (timeline-specific)
      this.orderGateway.emitOrderTimelineUpdate(
        order.id,
        OrderStatus.CANCELLED,
        new Date(),
      );

      return cancelledOrder;
    });
  }

  async getRestaurantOrders(restaurantId: string, status?: OrderStatus) {
    return this.prisma.order.findMany({
      where: {
        restaurantId,
        ...(status && { status }),
      },
      orderBy: {
        createdAt: 'desc',
      },
      include: {
        items: {
          include: {
            menuItem: true,
            variant: true,
          },
        },
        payment: true,
      },
    });
  }

  async getKitchenQueue(restaurantId: string) {
    return this.prisma.order.findMany({
      where: {
        restaurantId,
        status: {
          in: [OrderStatus.PAID, OrderStatus.PREPARING],
        },
      },
      orderBy: {
        createdAt: 'asc', // FIFO for kitchen fairness
      },
      include: {
        items: {
          include: {
            menuItem: true,
            variant: true,
          },
        },
      },
    });
  }

  async listOrders(params: {
    restaurantId: string;
    status?: OrderStatus;
    from?: string;
    to?: string;
    page: number;
    pageSize: number;
  }) {
    const { restaurantId, status, from, to, page, pageSize } = params;

    const where: Prisma.OrderWhereInput = {
      restaurantId,
    };

    if (status) {
      where.status = status;
    }

    if (from || to) {
      where.createdAt = {
        ...(from && { gte: new Date(from) }),
        ...(to && { lte: new Date(to) }),
      };
    }

    const [items, total] = await this.prisma.$transaction([
      this.prisma.order.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          payment: true,
          items: {
            include: {
              menuItem: true,
              variant: true,
            },
          },
        },
      }),
      this.prisma.order.count({ where }),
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

  async getOrderForUser(userId: string, restaurantId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: {
        id: orderId,
        restaurantId,
        userId,
      },
      include: {
        items: true,
        payment: true,
        history: true,
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    return order;
  }

  async listUserOrders(userId: string) {
    return this.prisma.order.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: { payment: true },
    });
  }

  async getOrderTimeline(restaurantId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: {
        id: orderId,
        restaurantId,
      },
      select: { id: true },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    const history = await this.prisma.orderStatusHistory.findMany({
      where: { orderId },
      orderBy: { changedAt: 'asc' },
    });

    return {
      orderId,
      timeline: history.map((h) => ({
        status: h.status,
        at: h.changedAt,
      })),
    };
  }

  async getOrderTimelineForUser(userId: string, orderId: string) {
    const order = await this.prisma.order.findFirst({
      where: {
        id: orderId,
        userId,
      },
      select: { id: true },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    const history = await this.prisma.orderStatusHistory.findMany({
      where: { orderId },
      orderBy: { changedAt: 'asc' },
    });

    return {
      orderId,
      timeline: history.map((h) => ({
        status: h.status,
        at: h.changedAt,
      })),
    };
  }

  isOrderDelayed(order: {
    estimatedReadyAt: Date | null;
    status: OrderStatus;
  }) {
    if (!order.estimatedReadyAt) return false;
    if (order.status === OrderStatus.READY) return false;

    return new Date() > order.estimatedReadyAt;
  }

  private async getActiveKitchenOrders(
    tx: Prisma.TransactionClient,
    restaurantId: string,
  ) {
    return tx.order.count({
      where: {
        restaurantId,
        status: {
          in: [OrderStatus.PAID, OrderStatus.PREPARING],
        },
      },
    });
  }

  private calculateSmartETA(now: Date, activeOrders: number) {
    const base = DEFAULT_PREP_TIME_MINUTES;
    const queueDelay =
      Math.max(0, activeOrders - 1) * PER_ORDER_QUEUE_DELAY_MINUTES;

    return new Date(now.getTime() + (base + queueDelay) * 60 * 1000);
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
        preparationStartedAt: true,
      },
    });

    if (!order) {
      throw new NotFoundException('Order not found');
    }

    // If ETA is not available yet
    if (!order.estimatedReadyAt) {
      return {
        status: order.status,
        eta: null,
        remainingMinutes: null,
      };
    }

    const now = new Date();
    const remainingMs = order.estimatedReadyAt.getTime() - now.getTime();
    const remainingMinutes = Math.max(Math.ceil(remainingMs / 60000), 0);

    return {
      status: order.status,
      eta: order.estimatedReadyAt,
      remainingMinutes,
    };
  }
}
