import { ScheduleQueryDto } from './dto/schedule-query.dto';
import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { CreateScheduleDto } from './dto/create-schedule.dto';
import { UpdateScheduleDto } from './dto/update-schedule.dto';
import { ScheduleIdDto } from './dto/schedule-id.dto';
import { SchedulesService } from './schedules.service';

@Controller('api/v1/schedules')
@Roles('Patient', 'Staff', 'Admin')
export class SchedulesController {
  constructor(private readonly schedules: SchedulesService) {}
  @Get()
  findAll(@Query() query: ScheduleQueryDto) { return this.schedules.findAll(query.serviceId); }
  @Get(':id')
  findOne(@Param() params: ScheduleIdDto) { return this.schedules.findOne(params.id); }
  @Post()
  @Roles('Staff', 'Admin')
  create(@Body() dto: CreateScheduleDto) { return this.schedules.create(dto); }
  @Patch(':id')
  @Roles('Staff', 'Admin')
  update(@Param() params: ScheduleIdDto, @Body() dto: UpdateScheduleDto) { return this.schedules.update(params.id, dto); }
  @Delete(':id')
  @Roles('Staff', 'Admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param() params: ScheduleIdDto) { return this.schedules.remove(params.id); }
}
