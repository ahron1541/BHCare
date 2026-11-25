import { IsString, Length, Matches } from 'class-validator';
import { ForgotPasswordDto } from './forgot-password.dto';

export class ResetPasswordDto extends ForgotPasswordDto {
  @IsString()
  @Matches(/^[0-9]{6}$/, { message: 'code must contain six digits.' })
  code!: string;

  @IsString()
  @Length(8, 128)
  @Matches(/\S/, { message: 'newPassword must not contain only whitespace.' })
  newPassword!: string;
}
