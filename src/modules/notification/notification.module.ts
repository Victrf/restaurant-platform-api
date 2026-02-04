import { Module } from '@nestjs/common';
import { NotificationService } from './notification.service';
import { NotificationController } from './notification.controller';
import { PrismaModule } from '../../prisma/prisma.module';
import { OrderModule } from '../order/order.module';

@Module({
  imports: [
    PrismaModule, // ✅ use module, not service
    OrderModule, // ✅ REQUIRED for OrderGateway
  ],
  controllers: [NotificationController],
  providers: [NotificationService],
  exports: [NotificationService],
})
export class NotificationModule {}
