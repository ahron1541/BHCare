import { Column, Entity, PrimaryGeneratedColumn, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { Service } from '../../services/entities/service.entity';
import { Appointment } from '../../appointments/entities/appointment.entity';

@Entity('schedules')
export class Schedule {
  @PrimaryGeneratedColumn({ name: 'ScheduleID', type: 'int' })
  scheduleId!: number;

  @Column({ name: 'ServiceID', type: 'int' })
  serviceId!: number;

  @Column({ name: 'ScheduleDate', type: 'date' })
  scheduleDate!: string;

  @Column({ name: 'ScheduleTime', type: 'time' })
  scheduleTime!: string;

  @Column({ name: 'ScheduleStatus', type: 'varchar', length: 20 })
  scheduleStatus!: 'Available' | 'Unavailable';

  @ManyToOne(() => Service, (service) => service.schedules, {
    nullable: false, onDelete: 'RESTRICT', onUpdate: 'RESTRICT', cascade: false,
  })
  @JoinColumn({ name: 'ServiceID', referencedColumnName: 'serviceId', foreignKeyConstraintName: 'FK_schedules_service' })
  service!: Service;

  @OneToMany(() => Appointment, (appointment) => appointment.schedule)
  appointments!: Appointment[];
}
