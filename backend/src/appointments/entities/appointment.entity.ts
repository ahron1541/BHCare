import { Column, Entity, PrimaryGeneratedColumn, ManyToOne, JoinColumn, OneToMany } from 'typeorm';
import { User } from '../../users/entities/user.entity';
import { Schedule } from '../../schedules/entities/schedule.entity';
import { Notification } from '../../notifications/entities/notification.entity';

@Entity('appointments')
export class Appointment {
  @PrimaryGeneratedColumn({ name: 'AppointmentID', type: 'int' })
  appointmentId!: number;

  @Column({ name: 'UserID', type: 'int' })
  userId!: number;

  @Column({ name: 'ScheduleID', type: 'int' })
  scheduleId!: number;

  @Column({ name: 'AppointmentStatus', type: 'varchar', length: 20 })
  appointmentStatus!: 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled';

  @Column({ name: 'DateBooked', type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  dateBooked!: Date;

  @ManyToOne(() => User, (user) => user.appointments, {
    nullable: false, onDelete: 'RESTRICT', onUpdate: 'RESTRICT', cascade: false,
  })
  @JoinColumn({ name: 'UserID', referencedColumnName: 'userId', foreignKeyConstraintName: 'FK_appointments_user' })
  user!: User;

  @ManyToOne(() => Schedule, (schedule) => schedule.appointments, {
    nullable: false, onDelete: 'RESTRICT', onUpdate: 'RESTRICT', cascade: false,
  })
  @JoinColumn({ name: 'ScheduleID', referencedColumnName: 'scheduleId', foreignKeyConstraintName: 'FK_appointments_schedule' })
  schedule!: Schedule;

  @OneToMany(() => Notification, (notification) => notification.appointment)
  notifications!: Notification[];
}
