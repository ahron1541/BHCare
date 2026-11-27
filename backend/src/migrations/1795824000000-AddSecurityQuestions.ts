import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSecurityQuestions1795824000000 implements MigrationInterface {
  name = 'AddSecurityQuestions1795824000000';
  transaction = false;

  async up(queryRunner: QueryRunner): Promise<void> {
    if (await queryRunner.hasTable('security_questions') || !await queryRunner.hasTable('users')) {
      throw new Error('Security question migration stopped: unexpected table state.');
    }
    await queryRunner.query('CREATE TABLE `security_questions` (`UserID` int NOT NULL, `Question` varchar(200) NOT NULL, `AnswerHash` varchar(255) NOT NULL, `Attempts` int NOT NULL DEFAULT 0, `AttemptWindowEndsAt` timestamp NULL, PRIMARY KEY (`UserID`), CONSTRAINT `FK_security_questions_user` FOREIGN KEY (`UserID`) REFERENCES `users` (`UserID`) ON DELETE RESTRICT ON UPDATE RESTRICT) ENGINE=InnoDB');
  }

  async down(): Promise<void> {
    throw new Error('Automatic removal of security questions is disabled.');
  }
}
