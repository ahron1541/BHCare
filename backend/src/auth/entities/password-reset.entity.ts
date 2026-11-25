import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from 'typeorm';
import { User } from '../../users/entities/user.entity';

@Entity('password_resets')
@Index('UQ_password_resets_user', ['userId'], { unique: true })
export class PasswordReset {
  @PrimaryGeneratedColumn({ name: 'ResetID', type: 'int' })
  resetId!: number;

  @Column({ name: 'UserID', type: 'int' })
  userId!: number;

  @Column({ name: 'CodeHash', type: 'varchar', length: 255, select: false })
  codeHash!: string;

  @Column({ name: 'ExpiresAt', type: 'timestamp' })
  expiresAt!: Date;

  @Column({ name: 'UsedAt', type: 'timestamp', nullable: true })
  usedAt!: Date | null;

  @Column({ name: 'Attempts', type: 'int', default: 0 })
  attempts!: number;

  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT', onUpdate: 'RESTRICT', cascade: false })
  @JoinColumn({ name: 'UserID', referencedColumnName: 'userId', foreignKeyConstraintName: 'FK_password_resets_user' })
  user!: User;
}
