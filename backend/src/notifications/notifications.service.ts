import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthenticatedRequest } from '../auth/authenticated-request';
import { Notification } from './entities/notification.entity';
import { appointmentMessage } from './appointment-time';

@Injectable()
export class NotificationsService {
  constructor(@InjectRepository(Notification) private readonly notifications: Repository<Notification>) {}

  async findAll(actor: NonNullable<AuthenticatedRequest['user']>) {
    let records: Notification[];
    try {
      records = await this.notifications.find({
        where: actor.role === 'Patient' ? { appointment: { userId: actor.userId } } : {},
        select: {
          notificationId: true, appointmentId: true, notificationType: true, sentAt: true,
          appointment: {
            appointmentId: true,
            schedule: {
              scheduleId: true, scheduleDate: true, scheduleTime: true,
              service: { serviceId: true, serviceName: true },
            },
          },
        },
        relations: { appointment: { schedule: { service: true } } },
        order: { notificationId: 'ASC' },
      });
    } catch { throw new ServiceUnavailableException('Notifications are temporarily unavailable.'); }

    return records.map(record => {
      const schedule = record.appointment?.schedule;
      const details = schedule?.service ? {
        serviceName: schedule.service.serviceName,
        scheduleDate: schedule.scheduleDate,
        scheduleTime: schedule.scheduleTime,
        message: appointmentMessage(record.notificationType, schedule.service.serviceName,
          schedule.scheduleDate, schedule.scheduleTime),
      } : {};
      // SentAt is record creation time, not proof of SMS delivery.
      return {
        notificationId: record.notificationId, appointmentId: record.appointmentId,
        notificationType: record.notificationType, sentAt: record.sentAt, ...details,
      };
    });
  }
}
