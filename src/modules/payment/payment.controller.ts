import { Controller, Post, Param, UseGuards } from '@nestjs/common';
import { PaymentService } from './payment.service';
import { AuthGuard } from '../../auth/auth.guard';
import { CurrentUser } from '../../auth/current-user.decorator';

@UseGuards(AuthGuard)
@Controller()
export class PaymentController {
  constructor(private readonly paymentService: PaymentService) {}

  @Post('orders/:orderId/pay')
  async payOrder(
    @Param('orderId') orderId: string,
    @CurrentUser() user: { id: string },
  ) {
    return this.paymentService.payOrder(orderId, user.id);
  }
}
