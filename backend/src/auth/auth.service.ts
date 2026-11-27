import { randomUUID } from 'node:crypto';
import { ConflictException, Injectable, ServiceUnavailableException, UnauthorizedException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { JwtService } from '@nestjs/jwt';
import { DataSource, Repository } from 'typeorm';
import { SecurityQuestion } from './entities/security-question.entity';
import { User } from '../users/entities/user.entity';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { PasswordService } from './password.service';

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User) private readonly users: Repository<User>,
    private readonly passwords: PasswordService,
    private readonly jwt: JwtService,
    private readonly dataSource: DataSource,
  ) {}

  private safeUser(user: User) {
    return { userId: user.userId, fullName: user.fullName, email: user.email,
      phoneNumber: user.phoneNumber, role: user.role };
  }

  async register(dto: RegisterDto) {
    // Explicit fields prevent mass assignment even if this method is called directly.
    const user = this.users.create({ fullName: dto.fullName, email: dto.email,
      phoneNumber: dto.phoneNumber, passwordHash: await this.passwords.hash(dto.password), role: 'Patient' });
    try {
      const answerHash = await this.passwords.hash(dto.securityAnswer.trim().toLowerCase());
      return await this.dataSource.transaction(async manager => {
        const saved = await manager.save(User, user);
        await manager.save(SecurityQuestion, manager.create(SecurityQuestion, {
          userId: saved.userId, question: dto.securityQuestion.trim(), answerHash,
          attempts: 0, attemptWindowEndsAt: null,
        }));
        return this.safeUser(saved);
      });
    } catch (error) {
      // The existing unique index also handles concurrent duplicate registrations.
      if ((error as { driverError?: { code?: string }; code?: string }).driverError?.code === 'ER_DUP_ENTRY' ||
          (error as { code?: string }).code === 'ER_DUP_ENTRY') {
        throw new ConflictException('Email is already registered.');
      }
      // Do not expose/log database errors containing query parameters or hashes.
      throw new ServiceUnavailableException('Registration is temporarily unavailable.');
    }
  }

  async login(dto: LoginDto) {
    let user: User | null;
    try {
      user = await this.users.createQueryBuilder('user').addSelect('user.passwordHash')
        .where('user.email = :email', { email: dto.email }).getOne();
    } catch {
      throw new ServiceUnavailableException('Login is temporarily unavailable.');
    }
    if (!user) {
      await this.passwords.checkMissingUser(dto.password);
      throw new UnauthorizedException('Invalid email or password.');
    }
    if (!await this.passwords.verify(dto.password, user.passwordHash)) {
      throw new UnauthorizedException('Invalid email or password.');
    }
    return {
      accessToken: await this.jwt.signAsync({ sub: user.userId, role: user.role, jti: randomUUID() }),
      tokenType: 'Bearer', expiresIn: 3600, user: this.safeUser(user),
    };
  }
}
