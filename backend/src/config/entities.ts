import { SecurityQuestion } from '../auth/entities/security-question.entity';
import { RevokedToken } from '../auth/entities/revoked-token.entity';
import { PasswordReset } from '../auth/entities/password-reset.entity';
import { User } from '../users/entities/user.entity';
import { Service } from '../services/entities/service.entity';
import { Schedule } from '../schedules/entities/schedule.entity';
import { Appointment } from '../appointments/entities/appointment.entity';
import { Notification } from '../notifications/entities/notification.entity';

export const entities = [User, Service, Schedule, Appointment, Notification, PasswordReset, RevokedToken, SecurityQuestion];
