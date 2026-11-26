import { ConflictException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Service } from './entities/service.entity';
import { ServiceDto } from './dto/service.dto';

@Injectable()
export class ServicesService {
  constructor(@InjectRepository(Service) private readonly services: Repository<Service>) {}

  private async database<T>(operation: () => Promise<T>): Promise<T> {
    try { return await operation(); }
    catch { throw new ServiceUnavailableException('Services are temporarily unavailable.'); }
  }

  findAll() {
    return this.database(() => this.services.find({ order: { serviceId: 'ASC' } }));
  }

  async findOne(serviceId: number) {
    const service = await this.database(() => this.services.findOneBy({ serviceId }));
    if (!service) throw new NotFoundException('Service not found.');
    return service;
  }

  create(dto: ServiceDto) {
    return this.database(() => this.services.save(this.services.create({ serviceName: dto.serviceName })));
  }

  async update(serviceId: number, dto: ServiceDto) {
    const result = await this.database(() => this.services.update({ serviceId }, { serviceName: dto.serviceName }));
    if (!result.affected) throw new NotFoundException('Service not found.');
    return this.findOne(serviceId);
  }

  async remove(serviceId: number): Promise<void> {
    let affected: number | null | undefined;
    try { affected = (await this.services.delete({ serviceId })).affected; }
    catch (error) {
      const code = (error as { driverError?: { code?: string }; code?: string }).driverError?.code ??
        (error as { code?: string }).code;
      // The existing foreign key is authoritative, including concurrent schedule inserts.
      if (code === 'ER_ROW_IS_REFERENCED_2' || code === 'ER_ROW_IS_REFERENCED') {
        throw new ConflictException('Service is used by a schedule and cannot be deleted.');
      }
      throw new ServiceUnavailableException('Services are temporarily unavailable.');
    }
    if (!affected) throw new NotFoundException('Service not found.');
  }
}
