import { IsIn } from 'class-validator';
export class UpdateAppointmentDto {
  @IsIn(['Pending', 'Confirmed', 'Completed', 'Cancelled'])
  appointmentStatus!: 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled';
}
