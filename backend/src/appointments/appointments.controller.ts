import { Body, Controller, Get, Param, Patch, Post, Req } from '@nestjs/common';
import { AuthenticatedRequest } from '../auth/authenticated-request';
import { Roles } from '../auth/decorators/roles.decorator';
import { AppointmentsService } from './appointments.service';
import { CreateAppointmentDto } from './dto/create-appointment.dto';
import { UpdateAppointmentDto } from './dto/update-appointment.dto';
import { AppointmentIdDto } from './dto/appointment-id.dto';

@Controller('api/v1/appointments')
@Roles('Patient', 'Staff', 'Admin')
export class AppointmentsController {
  constructor(private readonly appointments: AppointmentsService) {}
  @Post()
  @Roles('Patient')
  create(@Body() dto: CreateAppointmentDto, @Req() request: AuthenticatedRequest) {
    return this.appointments.create(dto, request.user!);
  }
  @Get()
  findAll(@Req() request: AuthenticatedRequest) { return this.appointments.findAll(request.user!); }
  @Get(':id')
  findOne(@Param() params: AppointmentIdDto, @Req() request: AuthenticatedRequest) {
    return this.appointments.findOne(params.id, request.user!);
  }
  @Patch(':id')
  update(@Param() params: AppointmentIdDto, @Body() dto: UpdateAppointmentDto, @Req() request: AuthenticatedRequest) {
    return this.appointments.update(params.id, dto, request.user!);
  }
}
