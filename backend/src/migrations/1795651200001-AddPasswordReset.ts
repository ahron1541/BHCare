import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddPasswordReset1795651200001 implements MigrationInterface {
  name = 'AddPasswordReset1795651200001';
  transaction = false;

  async up(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasTable('password_resets')) {
      throw new Error('Password reset migration stopped: table already exists.');
    }
    if (!await queryRunner.hasTable('users')) {
      throw new Error('Password reset migration stopped: users table is missing.');
    }
    await queryRunner.query('CREATE TABLE `password_resets` (`ResetID` int NOT NULL AUTO_INCREMENT, `UserID` int NOT NULL, `CodeHash` varchar(255) NOT NULL, `ExpiresAt` timestamp NOT NULL, `UsedAt` timestamp NULL, `Attempts` int NOT NULL DEFAULT 0, PRIMARY KEY (`ResetID`), UNIQUE INDEX `UQ_password_resets_user` (`UserID`), CONSTRAINT `FK_password_resets_user` FOREIGN KEY (`UserID`) REFERENCES `users` (`UserID`) ON DELETE RESTRICT ON UPDATE RESTRICT) ENGINE=InnoDB');
  }

  // Destructive; never run without separate approval.
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('password_resets');
  }
}
