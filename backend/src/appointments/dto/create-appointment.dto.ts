import { IsDateString, IsInt, IsString, Matches, Max, Min, ValidateIf } from 'class-validator';
export class CreateAppointmentDto {
  @ValidateIf(o => o.scheduleId !== undefined)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  scheduleId?: number;

  @ValidateIf(o => o.scheduleId === undefined || o.serviceId !== undefined)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  serviceId?: number;

  @ValidateIf(o => o.scheduleId === undefined || o.scheduleDate !== undefined)
  @IsString()
  @Matches(/^[1-9][0-9]{3}-[0-9]{2}-[0-9]{2}$/)
  @IsDateString({ strict: true })
  scheduleDate?: string;

  @ValidateIf(o => o.scheduleId === undefined || o.scheduleTime !== undefined)
  @IsString()
  @Matches(/^([01][0-9]|2[0-3]):[0-5][0-9]:[0-5][0-9]$/)
  scheduleTime?: string;
}
