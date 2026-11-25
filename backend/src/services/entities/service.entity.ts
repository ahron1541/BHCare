import { Column, Entity, PrimaryGeneratedColumn, OneToMany } from 'typeorm';
import { Schedule } from '../../schedules/entities/schedule.entity';

@Entity('services')
export class Service {
  @PrimaryGeneratedColumn({ name: 'ServiceID', type: 'int' })
  serviceId!: number;

  @Column({ name: 'ServiceName', type: 'varchar', length: 100 })
  serviceName!: string;

  @OneToMany(() => Schedule, (schedule) => schedule.service)
  schedules!: Schedule[];
}
