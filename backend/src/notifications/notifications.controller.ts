import { Controller, Get, Req } from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request';
import { NotificationsService } from './notifications.service';
@Controller('api/v1/notifications')
@Roles('Patient', 'Staff', 'Admin')
export class NotificationsController {
  constructor(private readonly notifications: NotificationsService) {}
  @Get()
  findAll(@Req() request: AuthenticatedRequest) { return this.notifications.findAll(request.user!); }
}
