import { IsString, Length, Matches } from 'class-validator';
import { ForgotPasswordDto } from './forgot-password.dto';

export class ResetPasswordDto extends ForgotPasswordDto {
  @IsString()
  @Length(1, 128)
  @Matches(/\S/)
  securityAnswer!: string;

  @IsString()
  @Length(8, 128)
  @Matches(/\S/, { message: 'newPassword must not contain only whitespace.' })
  newPassword!: string;
}
