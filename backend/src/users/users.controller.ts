import { Controller, Get, Param, Req } from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { AuthenticatedRequest } from '../auth/authenticated-request';
import { UserIdDto } from './dto/user-id.dto';
import { UsersService } from './users.service';

@Controller('api/v1/users')
export class UsersController {
  constructor(private readonly users: UsersService) {}
  // Static route precedes :id; identity comes only from the verified JWT guard.
  @Get('me')
  @Roles('Patient', 'Staff', 'Admin')
  me(@Req() request: AuthenticatedRequest) { return this.users.findOne(request.user!.userId); }
  @Get()
  @Roles('Admin')
  findAll() { return this.users.findAll(); }
  @Get(':id')
  @Roles('Admin')
  findOne(@Param() params: UserIdDto) { return this.users.findOne(params.id); }
}
