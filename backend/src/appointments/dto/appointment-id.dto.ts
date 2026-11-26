import { Transform } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';
export class AppointmentIdDto {
  @Transform(({ value }) => typeof value === 'string' && /^[0-9]+$/.test(value) ? Number(value) : NaN)
  @IsInt()
  @Min(1)
  @Max(2147483647)
  id!: number;
}
