import { BadRequestException, ConflictException, ForbiddenException, HttpException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AuthenticatedRequest } from '../auth/authenticated-request';
import { Schedule } from '../schedules/entities/schedule.entity';
import { Appointment } from './entities/appointment.entity';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { UpdateAppointmentDto } from './dto/update-appointment.dto';

type Actor = NonNullable<AuthenticatedRequest['user']>;

@Injectable()
export class AppointmentsService {
  constructor(@InjectRepository(Appointment) private readonly appointments: Repository<Appointment>,
    private readonly dataSource: DataSource) {}

  private scope(actor: Actor) { return actor.role === 'Patient' ? { userId: actor.userId } : {}; }

  private safe(appointment: Appointment) {
    return { appointmentId: appointment.appointmentId, userId: appointment.userId,
      scheduleId: appointment.scheduleId, appointmentStatus: appointment.appointmentStatus,
      dateBooked: appointment.dateBooked };
  }

  private async database<T>(operation: () => Promise<T>): Promise<T> {
    try { return await operation(); }
    catch (error) {
      if (error instanceof HttpException) throw error;
      const code = (error as { driverError?: { code?: string }; code?: string }).driverError?.code ??
        (error as { code?: string }).code;
      if (code === 'ER_NO_REFERENCED_ROW_2' || code === 'ER_NO_REFERENCED_ROW') {
        throw new NotFoundException('Referenced account or schedule not found.');
      }
      throw new ServiceUnavailableException('Appointments are temporarily unavailable.');
    }
  }

  async findAll(actor: Actor) {
    const records = await this.database(() => this.appointments.find({ where: this.scope(actor), order: { appointmentId: 'ASC' } }));
    return records.map(record => this.safe(record));
  }

  async findOne(appointmentId: number, actor: Actor) {
    const record = await this.database(() => this.appointments.findOneBy({ appointmentId, ...this.scope(actor) }));
    if (!record) throw new NotFoundException('Appointment not found.');
    return this.safe(record);
  }

  async create(dto: CreateAppointmentDto, actor: Actor) {
    if (actor.role !== 'Patient') throw new ForbiddenException('Only patients can book appointments.');
    const hasId = dto.scheduleId !== undefined;
    const hasSelection = [dto.serviceId, dto.scheduleDate, dto.scheduleTime].some(value => value !== undefined);
    if ((hasId && hasSelection) || (!hasId && [dto.serviceId, dto.scheduleDate, dto.scheduleTime].some(value => value === undefined))) {
      throw new BadRequestException('Provide scheduleId or serviceId, scheduleDate and scheduleTime, not both.');
    }
    return this.database(() => this.dataSource.transaction('READ COMMITTED', async manager => {
      // Hold a shared lock until insertion so availability cannot change midway through booking.
      const matches = hasId
        ? [await manager.findOne(Schedule, { where: { scheduleId: dto.scheduleId }, lock: { mode: 'pessimistic_read' } })]
        : await manager.createQueryBuilder(Schedule, 'schedule')
          .where('schedule.serviceId = :serviceId AND schedule.scheduleDate = :scheduleDate AND schedule.scheduleTime = :scheduleTime',
            { serviceId: dto.serviceId, scheduleDate: dto.scheduleDate, scheduleTime: dto.scheduleTime })
          .setLock('pessimistic_read').take(2).getMany();
      if (matches.length > 1) throw new ConflictException('Multiple schedules match. Select a scheduleId.');
      const schedule = matches[0];
      if (!schedule) throw new NotFoundException('Schedule not found.');
      if (schedule.scheduleStatus !== 'Available') throw new ConflictException('Schedule is unavailable.');
      const record = manager.create(Appointment, { userId: actor.userId, scheduleId: schedule.scheduleId, appointmentStatus: 'Pending' });
      // Omit DateBooked: MySQL supplies its existing CURRENT_TIMESTAMP default.
      return this.safe(await manager.save(Appointment, record));
    }));
  }

  async update(appointmentId: number, dto: UpdateAppointmentDto, actor: Actor) {
    return this.database(() => this.dataSource.transaction('READ COMMITTED', async manager => {
      const record = await manager.findOne(Appointment, {
        where: { appointmentId, ...this.scope(actor) }, lock: { mode: 'pessimistic_write' },
      });
      if (!record) throw new NotFoundException('Appointment not found.');
      if (actor.role === 'Patient' && dto.appointmentStatus !== 'Cancelled') {
        throw new ForbiddenException('Patients may only cancel their own appointments.');
      }
      const allowed = record.appointmentStatus === 'Pending' ? ['Confirmed', 'Cancelled'] :
        record.appointmentStatus === 'Confirmed' ? ['Completed', 'Cancelled'] : [];
      if (!allowed.includes(dto.appointmentStatus)) throw new ConflictException('Invalid appointment status change.');
      await manager.update(Appointment, { appointmentId: record.appointmentId }, { appointmentStatus: dto.appointmentStatus });
      record.appointmentStatus = dto.appointmentStatus;
      return this.safe(record);
    }));
  }
}
