import { BadRequestException, ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Service } from '../services/entities/service.entity';
import { Schedule } from './entities/schedule.entity';
import { CreateScheduleDto } from './dto/create-schedule.dto';
import { UpdateScheduleDto } from './dto/update-schedule.dto';

@Injectable()
export class SchedulesService {
  constructor(
    @InjectRepository(Schedule) private readonly schedules: Repository<Schedule>,
    @InjectRepository(Service) private readonly services: Repository<Service>,
  ) {}

  private async database<T>(operation: () => Promise<T>): Promise<T> {
    try { return await operation(); }
    catch (error) {
      const code = (error as { driverError?: { code?: string }; code?: string }).driverError?.code ??
        (error as { code?: string }).code;
      // Keep foreign keys authoritative if a referenced record changes concurrently.
      if (code === 'ER_NO_REFERENCED_ROW_2' || code === 'ER_NO_REFERENCED_ROW') {
        throw new NotFoundException('Service not found.');
      }
      if (code === 'ER_ROW_IS_REFERENCED_2' || code === 'ER_ROW_IS_REFERENCED') {
        throw new ConflictException('Schedule is used by an appointment and cannot be deleted.');
      }
      throw new ServiceUnavailableException('Schedules are temporarily unavailable.');
    }
  }

  private async requireService(serviceId: number): Promise<void> {
    const service = await this.database(() => this.services.findOneBy({ serviceId }));
    if (!service) throw new NotFoundException('Service not found.');
  }

  private withServiceName(schedule: Schedule) {
    return { scheduleId: schedule.scheduleId, serviceId: schedule.serviceId,
      serviceName: schedule.service.serviceName, scheduleDate: schedule.scheduleDate,
      scheduleTime: schedule.scheduleTime, scheduleStatus: schedule.scheduleStatus };
  }

  async findAll(serviceId?: number) {
    const records = await this.database(() => this.schedules.find({
      where: serviceId === undefined ? {} : { serviceId },
      relations: { service: true }, order: { scheduleId: 'ASC' } }));
    return records.map(schedule => this.withServiceName(schedule));
  }

  async findOne(scheduleId: number) {
    const schedule = await this.database(() => this.schedules.findOne({ where: { scheduleId }, relations: { service: true } }));
    if (!schedule) throw new NotFoundException('Schedule not found.');
    return this.withServiceName(schedule);
  }

  async create(dto: CreateScheduleDto) {
    await this.requireService(dto.serviceId);
    const schedule = this.schedules.create({ serviceId: dto.serviceId, scheduleDate: dto.scheduleDate,
      scheduleTime: dto.scheduleTime, scheduleStatus: dto.scheduleStatus });
    return this.database(() => this.schedules.save(schedule));
  }

  async update(scheduleId: number, dto: UpdateScheduleDto) {
    const changes: UpdateScheduleDto = {};
    if (dto.serviceId !== undefined) changes.serviceId = dto.serviceId;
    if (dto.scheduleDate !== undefined) changes.scheduleDate = dto.scheduleDate;
    if (dto.scheduleTime !== undefined) changes.scheduleTime = dto.scheduleTime;
    if (dto.scheduleStatus !== undefined) changes.scheduleStatus = dto.scheduleStatus;
    if (Object.keys(changes).length === 0) throw new BadRequestException('Provide at least one schedule field.');
    await this.findOne(scheduleId);
    if (dto.serviceId !== undefined) await this.requireService(dto.serviceId);
    const result = await this.database(() => this.schedules.update({ scheduleId }, changes));
    if (!result.affected) throw new NotFoundException('Schedule not found.');
    return this.findOne(scheduleId);
  }

  async remove(scheduleId: number): Promise<void> {
    const result = await this.database(() => this.schedules.delete({ scheduleId }));
    if (!result.affected) throw new NotFoundException('Schedule not found.');
  }
}
