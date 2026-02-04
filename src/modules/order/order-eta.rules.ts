import { OrderStatus } from '@prisma/client';

export const DEFAULT_PREP_TIME_MINUTES = 15;
export const PER_ORDER_QUEUE_DELAY_MINUTES = 5;

export const ETA_RELEVANT_STATUSES: OrderStatus[] = [
  OrderStatus.PREPARING,
  OrderStatus.READY,
];
