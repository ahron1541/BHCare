import { IsDateString, IsIn, IsInt, IsString, Matches, Max, Min, ValidateIf } from 'class-validator';

export class UpdateScheduleDto {
  @ValidateIf((_object, value) => value !== undefined)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  serviceId?: number;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @Matches(/^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$/)
  @IsDateString({ strict: true })
  scheduleDate?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @Matches(/^([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/)
  scheduleTime?: string;

  @ValidateIf((_object, value) => value !== undefined)
  @IsIn(['Available', 'Unavailable'])
  scheduleStatus?: 'Available' | 'Unavailable';
}
