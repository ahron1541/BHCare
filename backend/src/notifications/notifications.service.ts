import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthenticatedRequest } from '../auth/authenticated-request';
import { Notification } from './entities/notification.entity';

@Injectable()
export class NotificationsService {
  constructor(@InjectRepository(Notification) private readonly notifications: Repository<Notification>) {}
  async findAll(actor: NonNullable<AuthenticatedRequest['user']>) {
    let records: Notification[];
    try {
      records = await this.notifications.find({
        where: actor.role === 'Patient' ? { appointment: { userId: actor.userId } } : {},
        select: { notificationId: true, appointmentId: true, notificationType: true, sentAt: true },
        order: { notificationId: 'ASC' },
      });
    } catch { throw new ServiceUnavailableException('Notifications are temporarily unavailable.'); }
    // Read event records only. This endpoint neither sends messages nor verifies delivery.
    return records.map(record => ({ notificationId: record.notificationId, appointmentId: record.appointmentId,
      notificationType: record.notificationType, sentAt: record.sentAt }));
  }
}
