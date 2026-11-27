import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn } from 'typeorm';
import { User } from '../../users/entities/user.entity';

@Entity('security_questions')
export class SecurityQuestion {
  @PrimaryColumn({ name: 'UserID', type: 'int' })
  userId!: number;

  @Column({ name: 'Question', type: 'varchar', length: 200 })
  question!: string;

  @Column({ name: 'AnswerHash', type: 'varchar', length: 255, select: false })
  answerHash!: string;

  @Column({ name: 'Attempts', type: 'int', default: 0 })
  attempts!: number;

  @Column({ name: 'AttemptWindowEndsAt', type: 'timestamp', nullable: true })
  attemptWindowEndsAt!: Date | null;

  @ManyToOne(() => User, { nullable: false, onDelete: 'RESTRICT', onUpdate: 'RESTRICT', cascade: false })
  @JoinColumn({ name: 'UserID', referencedColumnName: 'userId', foreignKeyConstraintName: 'FK_security_questions_user' })
  user!: User;
}
