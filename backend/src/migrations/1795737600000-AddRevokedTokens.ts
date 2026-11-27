import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRevokedTokens1795737600000 implements MigrationInterface {
  name = 'AddRevokedTokens1795737600000';
  transaction = false;

  async up(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasTable('revoked_tokens')) {
      throw new Error('Token revocation migration stopped: table already exists.');
    }
    await queryRunner.query('CREATE TABLE `revoked_tokens` (`TokenHash` char(64) NOT NULL, `ExpiresAt` timestamp NOT NULL, PRIMARY KEY (`TokenHash`)) ENGINE=InnoDB');
  }

  // Destructive; requires separate approval. Never run automatically.
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('revoked_tokens');
  }
}
