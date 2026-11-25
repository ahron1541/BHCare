import { Column, Entity, PrimaryGeneratedColumn, ManyToOne, JoinColumn } from 'typeorm';
import { Appointment } from '../../appointments/entities/appointment.entity';

@Entity('notifications')
export class Notification {
  @PrimaryGeneratedColumn({ name: 'NotificationID', type: 'int' })
  notificationId!: number;

  @Column({ name: 'AppointmentID', type: 'int' })
  appointmentId!: number;

  @Column({ name: 'NotificationType', type: 'varchar', length: 20 })
  notificationType!: 'Confirmation' | 'Reminder';

  @Column({ name: 'SentAt', type: 'timestamp', default: () => 'CURRENT_TIMESTAMP' })
  sentAt!: Date;

  @ManyToOne(() => Appointment, (appointment) => appointment.notifications, {
    nullable: false, onDelete: 'RESTRICT', onUpdate: 'RESTRICT', cascade: false,
  })
  @JoinColumn({ name: 'AppointmentID', referencedColumnName: 'appointmentId', foreignKeyConstraintName: 'FK_notifications_appointment' })
  appointment!: Appointment;
}
