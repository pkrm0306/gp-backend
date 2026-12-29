import {
  BadRequestException,
  Body,
  CallHandler,
  Controller,
  Delete,
  ExecutionContext,
  Get,
  HttpCode,
  HttpStatus,
  Injectable,
  Param,
  Patch,
  PayloadTooLargeException,
  Post,
  Put,
  Query,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiTags,
  ApiOperation,
  ApiResponse,
  ApiParam,
  ApiBody,
  ApiConsumes,
} from '@nestjs/swagger';
import { adminImageMemoryMulterOptions } from '../common/upload/multer-universal.config';
import { SectorsService } from './sectors.service';
import { ListSectorsQueryDto } from './dto/list-sectors-query.dto';
import { CreateSectorDto } from './dto/create-sector.dto';
import { UpdateSectorDto } from './dto/update-sector.dto';
import { UpdateSectorStatusDto } from './dto/update-sector-status.dto';

const IconFileInterceptor = FileInterceptor('icon', {
  ...adminImageMemoryMulterOptions(),
  // Let the service reject unsupported files instead of silently dropping them.
  fileFilter: (_req, _file, callback) => callback(null, true),
});

@Injectable()
class SectorIconInterceptor extends IconFileInterceptor {
  async intercept(context: ExecutionContext, next: CallHandler) {
    try {
      return await super.intercept(context, next);
    } catch (error) {
      if (error instanceof PayloadTooLargeException) {
        throw new BadRequestException('Sector icon must be 5 MB or smaller');
      }
      throw error;
    }
  }
}

const sectorIconProperty = {
  type: 'string',
  format: 'binary',
  description: 'Optional sector icon (PNG, JPG/JPEG, WebP), maximum 5 MB',
} as const;

const sectorResponseDescription =
  'Sector data includes icon: a public image URL, or null when no icon is uploaded.';

@ApiTags('Sectors')
@Controller('api/sectors')
export class SectorsController {
  constructor(private readonly sectorsService: SectorsService) {}

  @Get()
  @ApiOperation({
    summary: 'List sectors (paginated)',
    description:
      'Pagination, search on name (case-insensitive), filter by status, sort by id or name. Example: ?page=1&limit=10&search=IT&status=1&sortBy=id&order=desc (limit up to 500; for full export use GET /api/sectors/export).',
  })
  @ApiResponse({
    status: 200,
    description: `Paginated list with total, page, limit. ${sectorResponseDescription}`,
  })
  async findAll(@Query() query: ListSectorsQueryDto) {
    return this.sectorsService.findAllPaginated(query);
  }

  /** Must be registered before GET :id */
  @Get('export')
  @ApiOperation({
    summary: 'Export sectors as CSV',
    description:
      'Applies same search and status filters as the list (no pagination).',
  })
  @ApiResponse({ status: 200, description: 'CSV file download' })
  async exportCsv(@Query() query: ListSectorsQueryDto) {
    const csv = await this.sectorsService.buildCsvExport(query);
    const buf = Buffer.from(csv, 'utf-8');
    return new StreamableFile(buf, {
      type: 'text/csv; charset=utf-8',
      disposition: 'attachment; filename="sectors-export.csv"',
    });
  }

  @Get(':id')
  @ApiOperation({ summary: 'Get sector by id' })
  @ApiParam({ name: 'id', description: 'Numeric sector id' })
  @ApiResponse({ status: 200, description: sectorResponseDescription })
  @ApiResponse({ status: 404, description: 'Not found' })
  async findOne(@Param('id') id: string) {
    const numericId = this.sectorsService.parseSectorId(id);
    const data = await this.sectorsService.findOneById(numericId);
    return {
      message: 'Sector retrieved successfully',
      data,
    };
  }

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @UseInterceptors(SectorIconInterceptor)
  @ApiConsumes('application/json', 'multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      required: ['name', 'icon'],
      properties: {
        name: { type: 'string', example: 'Agriculture' },
        description: { type: 'string' },
        status: { type: 'integer', enum: [0, 1], default: 1 },
        icon: {
          ...sectorIconProperty,
          description:
            'Required sector icon (PNG, JPG/JPEG, WebP), maximum 5 MB',
        },
      },
    },
  })
  @ApiOperation({ summary: 'Create sector' })
  @ApiResponse({
    status: 201,
    description: `Created. ${sectorResponseDescription}`,
  })
  async create(
    @Body() dto: CreateSectorDto,
    @UploadedFile() icon?: Express.Multer.File,
  ) {
    const data = await this.sectorsService.create(dto, icon);
    return {
      message: 'Sector created successfully',
      data,
    };
  }

  @Put(':id')
  @UseInterceptors(SectorIconInterceptor)
  @ApiConsumes('application/json', 'multipart/form-data')
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        name: { type: 'string', example: 'Agriculture' },
        description: { type: 'string' },
        status: { type: 'integer', enum: [0, 1] },
        icon: {
          ...sectorIconProperty,
          description:
            'Replacement sector icon (PNG, JPG/JPEG, WebP), maximum 5 MB. Required when the sector has no icon.',
        },
      },
    },
  })
  @ApiOperation({
    summary: 'Update sector name, description, status and/or icon',
  })
  @ApiParam({ name: 'id', description: 'Numeric sector id' })
  @ApiResponse({ status: 200, description: sectorResponseDescription })
  @ApiResponse({ status: 404, description: 'Not found' })
  async update(
    @Param('id') id: string,
    @Body() dto: UpdateSectorDto,
    @UploadedFile() icon?: Express.Multer.File,
  ) {
    const numericId = this.sectorsService.parseSectorId(id);
    const data = await this.sectorsService.update(numericId, dto, icon);
    return {
      message: 'Sector updated successfully',
      data,
    };
  }

  @Patch(':id/status')
  @ApiOperation({ summary: 'Set sector status (active/inactive)' })
  @ApiParam({ name: 'id', description: 'Numeric sector id' })
  @ApiResponse({ status: 404, description: 'Not found' })
  async patchStatus(
    @Param('id') id: string,
    @Body() dto: UpdateSectorStatusDto,
  ) {
    const numericId = this.sectorsService.parseSectorId(id);
    const data = await this.sectorsService.updateStatus(numericId, dto);
    return {
      message: 'Sector status updated successfully',
      data,
    };
  }

  @Delete(':id')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Soft delete sector' })
  @ApiParam({ name: 'id', description: 'Numeric sector id' })
  @ApiResponse({ status: 404, description: 'Not found' })
  @ApiResponse({
    status: 409,
    description: 'Sector is assigned to one or more categories',
  })
  async remove(@Param('id') id: string) {
    const numericId = this.sectorsService.parseSectorId(id);
    const data = await this.sectorsService.softDelete(numericId);
    return {
      message: 'Sector deleted successfully',
      data,
    };
  }
}
