import { Transform } from 'class-transformer';
import { IsInt, Max, Min, ValidateIf } from 'class-validator';
export class ScheduleQueryDto {
  @ValidateIf((_object, value) => value !== undefined)
  @Transform(({ value }) => typeof value === 'string' && /^[0-9]+$/.test(value) ? Number(value) : NaN)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  serviceId?: number;
}
