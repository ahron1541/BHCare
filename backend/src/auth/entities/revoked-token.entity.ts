import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('revoked_tokens')
export class RevokedToken {
  @PrimaryColumn({ name: 'TokenHash', type: 'char', length: 64 })
  tokenHash!: string;

  @Column({ name: 'ExpiresAt', type: 'timestamp' })
  expiresAt!: Date;
}
