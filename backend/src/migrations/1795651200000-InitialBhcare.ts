import { MigrationInterface, QueryRunner } from 'typeorm';

// Prepared from entity metadata against the empty database. Not yet applied.
export class InitialBhcare1795651200000 implements MigrationInterface {
  name = 'InitialBhcare1795651200000';
  transaction = false;

  async up(queryRunner: QueryRunner): Promise<void> {
    // Check every name before any application-table DDL. Never reuse existing tables.
    for (const table of ['users', 'services', 'schedules', 'appointments', 'notifications']) {
      if (await queryRunner.hasTable(table)) {
        throw new Error('Initial BHCare migration stopped: an application table already exists.');
      }
    }
    await queryRunner.query("CREATE TABLE `services` (`ServiceID` int NOT NULL AUTO_INCREMENT, `ServiceName` varchar(100) NOT NULL, PRIMARY KEY (`ServiceID`)) ENGINE=InnoDB");
    await queryRunner.query("CREATE TABLE `schedules` (`ScheduleID` int NOT NULL AUTO_INCREMENT, `ServiceID` int NOT NULL, `ScheduleDate` date NOT NULL, `ScheduleTime` time NOT NULL, `ScheduleStatus` varchar(20) NOT NULL, PRIMARY KEY (`ScheduleID`)) ENGINE=InnoDB");
    await queryRunner.query("CREATE TABLE `notifications` (`NotificationID` int NOT NULL AUTO_INCREMENT, `AppointmentID` int NOT NULL, `NotificationType` varchar(20) NOT NULL, `SentAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (`NotificationID`)) ENGINE=InnoDB");
    await queryRunner.query("CREATE TABLE `appointments` (`AppointmentID` int NOT NULL AUTO_INCREMENT, `UserID` int NOT NULL, `ScheduleID` int NOT NULL, `AppointmentStatus` varchar(20) NOT NULL, `DateBooked` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (`AppointmentID`)) ENGINE=InnoDB");
    await queryRunner.query("CREATE TABLE `users` (`UserID` int NOT NULL AUTO_INCREMENT, `FullName` varchar(100) NOT NULL, `Email` varchar(100) NOT NULL, `PhoneNumber` varchar(15) NOT NULL, `PasswordHash` varchar(255) NOT NULL, `Role` varchar(20) NOT NULL, UNIQUE INDEX `IDX_f73ebcea50dd1c375f20260dbe` (`Email`), PRIMARY KEY (`UserID`)) ENGINE=InnoDB");
    await queryRunner.query("ALTER TABLE `schedules` ADD CONSTRAINT `FK_schedules_service` FOREIGN KEY (`ServiceID`) REFERENCES `services`(`ServiceID`) ON DELETE RESTRICT ON UPDATE RESTRICT");
    await queryRunner.query("ALTER TABLE `notifications` ADD CONSTRAINT `FK_notifications_appointment` FOREIGN KEY (`AppointmentID`) REFERENCES `appointments`(`AppointmentID`) ON DELETE RESTRICT ON UPDATE RESTRICT");
    await queryRunner.query("ALTER TABLE `appointments` ADD CONSTRAINT `FK_appointments_user` FOREIGN KEY (`UserID`) REFERENCES `users`(`UserID`) ON DELETE RESTRICT ON UPDATE RESTRICT");
    await queryRunner.query("ALTER TABLE `appointments` ADD CONSTRAINT `FK_appointments_schedule` FOREIGN KEY (`ScheduleID`) REFERENCES `schedules`(`ScheduleID`) ON DELETE RESTRICT ON UPDATE RESTRICT");
  }

  // Destructive: run only with explicit approval and a verified backup.
  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.dropTable('notifications');
    await queryRunner.dropTable('appointments');
    await queryRunner.dropTable('schedules');
    await queryRunner.dropTable('services');
    await queryRunner.dropTable('users');
  }
}
