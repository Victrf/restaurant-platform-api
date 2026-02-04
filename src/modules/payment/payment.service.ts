import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { PaymentStatus, OrderStatus } from '@prisma/client';

@Injectable()
export class PaymentService {
  constructor(private readonly prisma: PrismaService) {}

  async payOrder(orderId: string, userId: string) {
    return this.prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({
        where: { id: orderId },
      });

      if (!order) {
        throw new NotFoundException('Order not found');
      }

      if (order.userId !== userId) {
        throw new BadRequestException(
          'You are not allowed to pay for this order',
        );
      }

      if (order.status !== OrderStatus.CREATED) {
        throw new BadRequestException('Only CREATED orders can be paid for');
      }

      const existingPayment = await tx.payment.findUnique({
        where: { orderId },
      });

      if (existingPayment) {
        throw new BadRequestException('Order already has a payment');
      }

      const payment = await tx.payment.create({
        data: {
          orderId,
          amount: order.totalAmount,
          provider: 'MOCK',
          status: PaymentStatus.SUCCESS,
        },
      });

      await tx.order.update({
        where: { id: order.id },
        data: { status: OrderStatus.PAID },
      });

      return payment;
    });
  }
}
