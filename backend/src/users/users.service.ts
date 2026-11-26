import { Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { User } from './entities/user.entity';

@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private readonly users: Repository<User>) {}
  private readonly fields = { userId: true, fullName: true, email: true, phoneNumber: true, role: true } as const;
  private safe(user: User) {
    return { userId: user.userId, fullName: user.fullName, email: user.email, phoneNumber: user.phoneNumber, role: user.role };
  }
  private async database<T>(operation: () => Promise<T>): Promise<T> {
    try { return await operation(); }
    catch { throw new ServiceUnavailableException('Users are temporarily unavailable.'); }
  }
  async findAll() {
    const users = await this.database(() => this.users.find({ select: this.fields, order: { userId: 'ASC' } }));
    return users.map(user => this.safe(user));
  }
  async findOne(userId: number) {
    const user = await this.database(() => this.users.findOne({ where: { userId }, select: this.fields }));
    if (!user) throw new NotFoundException('User not found.');
    return this.safe(user);
  }
}
