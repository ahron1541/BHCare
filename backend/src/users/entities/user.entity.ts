import { Column, Entity, PrimaryGeneratedColumn, OneToMany } from 'typeorm';
import { Appointment } from '../../appointments/entities/appointment.entity';

@Entity('users')
export class User {
  @PrimaryGeneratedColumn({ name: 'UserID', type: 'int' })
  userId!: number;

  @Column({ name: 'FullName', type: 'varchar', length: 100 })
  fullName!: string;

  @Column({ name: 'Email', type: 'varchar', length: 100, unique: true })
  email!: string;

  @Column({ name: 'PhoneNumber', type: 'varchar', length: 15 })
  phoneNumber!: string;

  @Column({ name: 'PasswordHash', type: 'varchar', length: 255, select: false })
  passwordHash!: string;

  @Column({ name: 'Role', type: 'varchar', length: 20 })
  role!: 'Patient' | 'Staff' | 'Admin';

  @OneToMany(() => Appointment, (appointment) => appointment.user)
  appointments!: Appointment[];
}
