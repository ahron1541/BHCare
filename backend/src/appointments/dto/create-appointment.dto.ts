import { IsInt, Max, Min } from 'class-validator';
export class CreateAppointmentDto {
  @IsInt()
  @Min(1)
  @Max(2147483647)
  scheduleId!: number;
}
