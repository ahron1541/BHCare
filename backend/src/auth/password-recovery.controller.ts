import { Body, Controller, HttpCode, HttpStatus, Post, Req } from '@nestjs/common';
import { Public } from './decorators/public.decorator';
import { ForgotPasswordDto } from './dto/forgot-password.dto';
import { ResetPasswordDto } from './dto/reset-password.dto';
import { PasswordRecoveryService } from './password-recovery.service';

@Controller('api/v1/auth')
export class PasswordRecoveryController {
  constructor(private readonly recovery: PasswordRecoveryService) {}

  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  forgot(@Body() dto: ForgotPasswordDto, @Req() request: { ip?: string; socket?: { remoteAddress?: string } }) {
    return this.recovery.forgot(dto.email, request.socket?.remoteAddress ?? 'unknown');
  }

  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  reset(@Body() dto: ResetPasswordDto, @Req() request: { socket?: { remoteAddress?: string } }) {
    return this.recovery.reset(dto, request.socket?.remoteAddress ?? 'unknown');
  }
}
