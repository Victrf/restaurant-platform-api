import {
  Controller,
  Get,
  Query,
  UseGuards,
  Patch,
  Param,
  Body,
} from '@nestjs/common';
import { NotificationService } from './notification.service';
import { AuthGuard } from '../../auth/auth.guard';
import { CurrentUser } from '../../auth/current-user.decorator';
import type { JwtPayload } from '../../auth/jwt-payload.interface';

@UseGuards(AuthGuard)
@Controller()
export class NotificationController {
  constructor(private readonly notificationService: NotificationService) {}

  @Get('me/notifications')
  getMyNotifications(
    @CurrentUser() user: JwtPayload,
    @Query('page') page = '1',
    @Query('pageSize') pageSize = '20',
  ) {
    return this.notificationService.listUserNotifications({
      userId: user.id,
      page: Number(page),
      pageSize: Number(pageSize),
    });
  }
  @Patch('me/notifications/:id/read')
  markNotificationAsRead(
    @CurrentUser() user: JwtPayload,
    @Param('id') notificationId: string,
  ) {
    return this.notificationService.markAsRead(user.id, notificationId);
  }
  @Patch('me/notifications/read-all')
  markAllAsRead(@CurrentUser() user: JwtPayload) {
    return this.notificationService.markAllAsRead(user.id);
  }
  @Patch('me/notifications/:id/delete')
  deleteNotification(
    @CurrentUser() user: JwtPayload,
    @Param('id') notificationId: string,
  ) {
    return this.notificationService.deleteNotification(user.id, notificationId);
  }

  @Patch('me/notifications/preferences')
  updatePreferences(
    @CurrentUser() user: JwtPayload,
    @Body()
    body: {
      order?: boolean;
      marketing?: boolean;
      system?: boolean;
    },
  ) {
    return this.notificationService.updatePreferences(user.id, body);
  }

  @Patch('me/notifications/mute')
  muteNotifications(
    @CurrentUser() user: JwtPayload,
    @Body('until') until: string,
  ) {
    return this.notificationService.updatePreferences(user.id, {
      muteUntil: new Date(until),
    });
  }

  @Patch('me/notifications/unmute')
  unmuteNotifications(@CurrentUser() user: JwtPayload) {
    return this.notificationService.updatePreferences(user.id, {
      muteUntil: null,
    });
  }
}
