import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Delete,
  UseGuards,
  Query,
} from '@nestjs/common';
import type { JwtPayload } from '../../auth/jwt-payload.interface';
import { CurrentUser } from '../../auth/current-user.decorator';
import { OrderService } from './order.service';
import { AuthGuard } from '../../auth/auth.guard';
import { CreateOrderDto } from './dto/create-order.dto';
import { UpdateOrderStatusDto } from './dto/update-order-status.dto';
import { OrderStatus } from '@prisma/client';

@UseGuards(AuthGuard)
@Controller()
export class OrderController {
  constructor(private readonly orderService: OrderService) {}

  // -------------------------
  // Create order (Customer)
  // -------------------------
  @Post('restaurants/:restaurantId/orders')
  createOrder(
    @Param('restaurantId') restaurantId: string,
    @Body() body: CreateOrderDto,
  ) {
    return this.orderService.createOrder(restaurantId, body);
  }

  // -------------------------
  // Get single order
  // -------------------------
  @Get('restaurants/:restaurantId/orders/:orderId')
  getOrder(
    @Param('restaurantId') restaurantId: string,
    @Param('orderId') orderId: string,
  ) {
    return this.orderService.getOrder(restaurantId, orderId);
  }

  @Get('restaurants/:restaurantId/orders/:orderId/timeline')
  getOrderTimeline(
    @Param('restaurantId') restaurantId: string,
    @Param('orderId') orderId: string,
  ) {
    return this.orderService.getOrderTimeline(restaurantId, orderId);
  }

  @Get('me/orders/:orderId/timeline')
  getMyOrderTimeline(
    @CurrentUser() user: JwtPayload,
    @Param('orderId') orderId: string,
  ) {
    return this.orderService.getOrderTimelineForUser(user.id, orderId);
  }

  // -------------------------
  // Update order status (Restaurant)
  // -------------------------
  @Patch('restaurants/:restaurantId/orders/:orderId/status')
  updateOrderStatus(
    @Param('restaurantId') restaurantId: string,
    @Param('orderId') orderId: string,
    @Body() body: UpdateOrderStatusDto,
  ) {
    return this.orderService.updateOrderStatus(
      restaurantId,
      orderId,
      body.status,
    );
  }

  // -------------------------
  // Cancel order (Customer)
  // -------------------------
  @Delete('restaurants/:restaurantId/orders/:orderId')
  cancelOrder(
    @Param('restaurantId') restaurantId: string,
    @Param('orderId') orderId: string,
  ) {
    return this.orderService.cancelOrder(restaurantId, orderId);
  }

  @Get('restaurants/:restaurantId/kitchen/orders')
  getKitchenQueue(@Param('restaurantId') restaurantId: string) {
    return this.orderService.getKitchenQueue(restaurantId);
  }

  @Get('me/orders')
  getMyOrders(@CurrentUser() user: JwtPayload) {
    return this.orderService.listUserOrders(user.id);
  }

  @Patch('restaurants/:restaurantId/orders/:orderId/start-preparing')
  startPreparing(
    @Param('restaurantId') restaurantId: string,
    @Param('orderId') orderId: string,
  ) {
    return this.orderService.updateOrderStatus(
      restaurantId,
      orderId,
      OrderStatus.PREPARING,
    );
  }

  @Patch('restaurants/:restaurantId/orders/:orderId/mark-ready')
  markReady(
    @Param('restaurantId') restaurantId: string,
    @Param('orderId') orderId: string,
  ) {
    return this.orderService.updateOrderStatus(
      restaurantId,
      orderId,
      OrderStatus.READY,
    );
  }

  @Get('restaurants/:restaurantId/orders')
  listOrders(
    @Param('restaurantId') restaurantId: string,
    @Query('status') status?: OrderStatus,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('page') page = '1',
    @Query('pageSize') pageSize = '20',
  ) {
    return this.orderService.listOrders({
      restaurantId,
      status,
      from,
      to,
      page: Number(page),
      pageSize: Number(pageSize),
    });
  }

  @UseGuards(AuthGuard)
  @Get('orders/:orderId/eta')
  getOrderEta(
    @Param('orderId') orderId: string,
    @CurrentUser() user: JwtPayload,
  ) {
    return this.orderService.getOrderEta(orderId, user.id);
  }
}
