import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource } from 'typeorm';
import { Appointment } from '../appointments/entities/appointment.entity';
import { Schedule } from '../schedules/entities/schedule.entity';
import { Notification } from './entities/notification.entity';
import { appointmentTime } from './appointment-time';

@Injectable()
export class ReminderWorker implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(ReminderWorker.name);
  private timer?: ReturnType<typeof setInterval>;
  private running?: Promise<number>;
  private stopping = false;
  constructor(private readonly dataSource: DataSource, private readonly config: ConfigService) {}

  onApplicationBootstrap() {
    if (this.config.get<string>('APPOINTMENT_REMINDERS_ENABLED') !== 'true') return;
    this.timer = setInterval(() => { void this.runOnce(); }, 60000);
    this.timer.unref();
    void this.runOnce();
  }
  async onModuleDestroy() {
    this.stopping = true;
    if (this.timer) clearInterval(this.timer);
    await this.running;
  }
  // Internal worker entry point for controlled tests; never exposed through HTTP.
  runOnce(now = new Date()): Promise<number> {
    if (this.stopping || !Number.isFinite(now.getTime())) return Promise.resolve(0);
    if (this.running) return this.running;
    this.running = this.check(now).catch(() => {
      this.logger.warn('Appointment reminder check could not finish; a later check will try again.');
      return 0;
    }).finally(() => { this.running = undefined; });
    return this.running;
  }
  private async check(now: Date): Promise<number> {
    const candidates = await this.dataSource.getRepository(Appointment).find({
      where: { appointmentStatus: 'Confirmed' }, select: { appointmentId: true }, order: { appointmentId: 'ASC' },
    });
    let created = 0;
    for (const candidate of candidates) {
      if (this.stopping) break;
      created += await this.dataSource.transaction('READ COMMITTED', async manager => {
        // All worker instances lock the same appointment before checking/inserting.
        // Status updates already use this lock; restart safety comes from stored rows.
        const appointment = await manager.findOne(Appointment, { where: { appointmentId: candidate.appointmentId }, lock: { mode: 'pessimistic_write' } });
        if (!appointment || appointment.appointmentStatus !== 'Confirmed') return 0;
        const schedule = await manager.findOne(Schedule, { where: { scheduleId: appointment.scheduleId }, lock: { mode: 'pessimistic_read' } });
        if (!schedule) return 0;
        const scheduled = appointmentTime(schedule.scheduleDate, schedule.scheduleTime);
        const remaining = scheduled ? scheduled.getTime() - now.getTime() : 0;
        if (remaining <= 0 || remaining > 86400000) return 0;
        if (await manager.findOne(Notification, { where: { appointmentId: appointment.appointmentId, notificationType: 'Reminder' } })) return 0;
        // SentAt means creation of an in-system record, not SMS delivery.
        await manager.save(Notification, manager.create(Notification, { appointmentId: appointment.appointmentId, notificationType: 'Reminder' }));
        return 1;
      });
    }
    return created;
  }
}
