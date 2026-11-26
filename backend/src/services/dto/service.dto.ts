import { Transform } from 'class-transformer';
import { IsString, Length } from 'class-validator';

export class ServiceDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Length(1, 100)
  serviceName!: string;
}
