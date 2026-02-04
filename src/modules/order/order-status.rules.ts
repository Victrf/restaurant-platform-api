import { OrderStatus } from '@prisma/client';

export const ORDER_STATUS_TRANSITIONS: Record<
  OrderStatus,
  readonly OrderStatus[]
> = {
  [OrderStatus.CREATED]: [OrderStatus.PAID, OrderStatus.CANCELLED],

  [OrderStatus.PAID]: [OrderStatus.PREPARING, OrderStatus.CANCELLED],

  [OrderStatus.PREPARING]: [OrderStatus.READY],

  [OrderStatus.READY]: [OrderStatus.COMPLETED],

  [OrderStatus.COMPLETED]: [],

  [OrderStatus.CANCELLED]: [],
};
