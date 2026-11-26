import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Param, Patch, Post } from '@nestjs/common';
import { Roles } from '../auth/decorators/roles.decorator';
import { ServiceDto } from './dto/service.dto';
import { ServiceIdDto } from './dto/service-id.dto';
import { ServicesService } from './services.service';

@Controller('api/v1/services')
@Roles('Patient', 'Staff', 'Admin')
export class ServicesController {
  constructor(private readonly services: ServicesService) {}

  @Get()
  findAll() { return this.services.findAll(); }

  @Get(':id')
  findOne(@Param() params: ServiceIdDto) { return this.services.findOne(params.id); }

  @Post()
  @Roles('Staff', 'Admin')
  create(@Body() dto: ServiceDto) { return this.services.create(dto); }

  @Patch(':id')
  @Roles('Staff', 'Admin')
  update(@Param() params: ServiceIdDto, @Body() dto: ServiceDto) { return this.services.update(params.id, dto); }

  @Delete(':id')
  @Roles('Staff', 'Admin')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(@Param() params: ServiceIdDto) { return this.services.remove(params.id); }
}
