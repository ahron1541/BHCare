import { IsDateString, IsIn, IsInt, IsString, Matches, Max, Min } from 'class-validator';

export class CreateScheduleDto {
  @IsInt()
  @Min(1)
  @Max(2147483647)
  serviceId!: number;

  @IsString()
  @Matches(/^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$/)
  @IsDateString({ strict: true })
  scheduleDate!: string;

  @IsString()
  @Matches(/^([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/)
  scheduleTime!: string;

  @IsIn(['Available', 'Unavailable'])
  scheduleStatus!: 'Available' | 'Unavailable';
}
