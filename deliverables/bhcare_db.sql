-- --------------------------------------------------------
-- Host:                         127.0.0.1
-- Server version:               8.0.46 - MySQL Community Server - GPL
-- Server OS:                    Win64
-- HeidiSQL Version:             12.22.0.7382
-- --------------------------------------------------------

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET NAMES utf8 */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;


-- Dumping database structure for bhcare_db
CREATE DATABASE IF NOT EXISTS `bhcare_db` /*!40100 DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_0900_ai_ci */ /*!80016 DEFAULT ENCRYPTION='N' */;
USE `bhcare_db`;

-- Dumping structure for table bhcare_db.appointments
CREATE TABLE IF NOT EXISTS `appointments` (
  `AppointmentID` int NOT NULL AUTO_INCREMENT,
  `UserID` int NOT NULL,
  `ScheduleID` int NOT NULL,
  `AppointmentStatus` varchar(20) NOT NULL,
  `DateBooked` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`AppointmentID`),
  KEY `FK_appointments_user` (`UserID`),
  KEY `FK_appointments_schedule` (`ScheduleID`),
  CONSTRAINT `FK_appointments_schedule` FOREIGN KEY (`ScheduleID`) REFERENCES `schedules` (`ScheduleID`) ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `FK_appointments_user` FOREIGN KEY (`UserID`) REFERENCES `users` (`UserID`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Dumping data for table bhcare_db.appointments: ~0 rows (approximately)

-- Dumping structure for table bhcare_db.migrations
CREATE TABLE IF NOT EXISTS `migrations` (
  `id` int NOT NULL AUTO_INCREMENT,
  `timestamp` bigint NOT NULL,
  `name` varchar(255) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Dumping data for table bhcare_db.migrations: ~1 rows (approximately)
INSERT INTO `migrations` (`id`, `timestamp`, `name`) VALUES
	(1, 1795651200000, 'InitialBhcare1795651200000'),
	(2, 1795651200001, 'AddPasswordReset1795651200001');

-- Dumping structure for table bhcare_db.notifications
CREATE TABLE IF NOT EXISTS `notifications` (
  `NotificationID` int NOT NULL AUTO_INCREMENT,
  `AppointmentID` int NOT NULL,
  `NotificationType` varchar(20) NOT NULL,
  `SentAt` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`NotificationID`),
  KEY `FK_notifications_appointment` (`AppointmentID`),
  CONSTRAINT `FK_notifications_appointment` FOREIGN KEY (`AppointmentID`) REFERENCES `appointments` (`AppointmentID`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Dumping data for table bhcare_db.notifications: ~0 rows (approximately)

-- Dumping structure for table bhcare_db.schedules
CREATE TABLE IF NOT EXISTS `schedules` (
  `ScheduleID` int NOT NULL AUTO_INCREMENT,
  `ServiceID` int NOT NULL,
  `ScheduleDate` date NOT NULL,
  `ScheduleTime` time NOT NULL,
  `ScheduleStatus` varchar(20) NOT NULL,
  PRIMARY KEY (`ScheduleID`),
  KEY `FK_schedules_service` (`ServiceID`),
  CONSTRAINT `FK_schedules_service` FOREIGN KEY (`ServiceID`) REFERENCES `services` (`ServiceID`) ON DELETE RESTRICT ON UPDATE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Dumping data for table bhcare_db.schedules: ~0 rows (approximately)

-- Dumping structure for table bhcare_db.services
CREATE TABLE IF NOT EXISTS `services` (
  `ServiceID` int NOT NULL AUTO_INCREMENT,
  `ServiceName` varchar(100) NOT NULL,
  PRIMARY KEY (`ServiceID`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Dumping data for table bhcare_db.services: ~0 rows (approximately)

-- Dumping structure for table bhcare_db.users
CREATE TABLE IF NOT EXISTS `users` (
  `UserID` int NOT NULL AUTO_INCREMENT,
  `FullName` varchar(100) NOT NULL,
  `Email` varchar(100) NOT NULL,
  `PhoneNumber` varchar(15) NOT NULL,
  `PasswordHash` varchar(255) NOT NULL,
  `Role` varchar(20) NOT NULL,
  PRIMARY KEY (`UserID`),
  UNIQUE KEY `IDX_f73ebcea50dd1c375f20260dbe` (`Email`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Dumping data for table bhcare_db.users: ~0 rows (approximately)
INSERT INTO `users` (`UserID`, `FullName`, `Email`, `PhoneNumber`, `PasswordHash`, `Role`) VALUES
	(1, 'Fictional BHCare Verification Patient', 'bhcare-test-b58ab4ec-39f9-4326-ac37-53590218549f@example.com', '00000000000', 'scrypt$32768$8$3$500e2943941af2f9c828e379ec4ca288$c0d2396f60fefe5691555183ac206451c927640abc15d1f2e0478eaf70d55f877d3f9c96a70f043967c790ab38caaa4c2a6ed14cc203945c5a3ec04f63512b2b', 'Patient');

/*!40103 SET TIME_ZONE=IFNULL(@OLD_TIME_ZONE, 'system') */;
/*!40101 SET SQL_MODE=IFNULL(@OLD_SQL_MODE, '') */;
/*!40014 SET FOREIGN_KEY_CHECKS=IFNULL(@OLD_FOREIGN_KEY_CHECKS, 1) */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40111 SET SQL_NOTES=IFNULL(@OLD_SQL_NOTES, 1) */;
