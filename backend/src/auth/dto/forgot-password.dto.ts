import { IsString, Matches, MaxLength } from 'class-validator';

export class ForgotPasswordDto {
  @IsString()
  @Matches(/^\+?[0-9]{7,14}$/, { message: 'phoneNumber must contain 7 to 14 digits, with an optional leading +.' })
  @MaxLength(15)
  phoneNumber!: string;
}
