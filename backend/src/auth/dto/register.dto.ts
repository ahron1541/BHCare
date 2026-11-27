import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, Matches, MaxLength } from 'class-validator';

export class RegisterDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Length(1, 100)
  fullName!: string;

  @Transform(({ value }) => typeof value === 'string' ? value.trim().toLowerCase() : value)
  @IsEmail()
  @MaxLength(100)
  email!: string;

  @IsString()
  @Matches(/^\+?[0-9]{7,14}$/, { message: 'phoneNumber must contain 7 to 14 digits, with an optional leading +.' })
  @MaxLength(15)
  phoneNumber!: string;

  @IsString()
  @Length(8, 128)
  @Matches(/\S/, { message: 'password must not contain only whitespace.' })
  password!: string;

  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  @IsString()
  @Length(1, 200)
  @Matches(/\S/)
  securityQuestion!: string;

  @IsString()
  @Length(1, 128)
  @Matches(/\S/)
  securityAnswer!: string;
}
