import { BadRequestException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DataSource, EntityManager } from 'typeorm';
import { User } from '../users/entities/user.entity';
import { SecurityQuestion } from './entities/security-question.entity';
import { PasswordService } from './password.service';
import { RecoveryThrottle } from './recovery-throttle';
import { ResetPasswordDto } from './dto/reset-password.dto';

@Injectable()
export class PasswordRecoveryService {
  constructor(private readonly dataSource: DataSource, private readonly passwords: PasswordService,
    private readonly config: ConfigService, private readonly throttle: RecoveryThrottle) {}

  private assertLocal(address: string) {
    if (!['development', 'test'].includes(this.config.get<string>('NODE_ENV') ?? '') ||
        !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address)) {
      throw new ServiceUnavailableException('Password recovery is unavailable.');
    }
    this.throttle.check(address);
  }

  private async eligible(manager: EntityManager, email: string) {
    const user = await manager.findOne(User, { where: { email },
      select: { userId: true, email: true, role: true }, lock: { mode: 'pessimistic_write' } });
    // Local classroom testing only; production requires verified account ownership.
    return user?.role === 'Patient' ? user : null;
  }

  async forgot(email: string, address: string) {
    this.assertLocal(address);
    const generic = { message: 'If this account is eligible, its security question is available.' };
    try {
      return await this.dataSource.transaction('READ COMMITTED', async manager => {
        const user = await this.eligible(manager, email);
        const question = user && await manager.findOne(SecurityQuestion, { where: { userId: user.userId } });
        return question ? { ...generic, securityQuestion: question.question } : generic;
      });
    } catch { throw new ServiceUnavailableException('Password recovery is temporarily unavailable.'); }
  }

  async reset(dto: ResetPasswordDto, address: string) {
    this.assertLocal(address);
    let accepted: boolean;
    try {
      accepted = await this.dataSource.transaction('READ COMMITTED', async manager => {
        // Always lock the user first, then its question: simultaneous resets serialize.
        const user = await this.eligible(manager, dto.email);
        const question = user && await manager.findOne(SecurityQuestion, { where: { userId: user.userId },
          select: { userId: true, answerHash: true, attempts: true, attemptWindowEndsAt: true },
          lock: { mode: 'pessimistic_write' } });
        if (!user || !question) { await this.passwords.checkMissingUser(dto.securityAnswer); return false; }
        const now = Date.now();
        if (!question.attemptWindowEndsAt || question.attemptWindowEndsAt.getTime() <= now) {
          question.attempts = 0; question.attemptWindowEndsAt = new Date(now + 600000);
        }
        if (question.attempts >= 5) return false;
        if (!await this.passwords.verify(dto.securityAnswer.trim().toLowerCase(), question.answerHash)) {
          question.attempts++;
          await manager.save(SecurityQuestion, question);
          return false;
        }
        await manager.update(User, { userId: user.userId }, { passwordHash: await this.passwords.hash(dto.newPassword) });
        question.attempts = 5;
        question.attemptWindowEndsAt = new Date(now + 600000);
        await manager.save(SecurityQuestion, question);
        return true;
      });
    } catch { throw new ServiceUnavailableException('Password recovery is temporarily unavailable.'); }
    if (!accepted) throw new BadRequestException('Invalid recovery details or recovery temporarily locked.');
    return { message: 'Password reset successfully.' };
  }
}
