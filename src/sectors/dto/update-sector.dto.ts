import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MinLength,
} from 'class-validator';

export class UpdateSectorDto {
  @ApiPropertyOptional({ example: 'Agriculture' })
  @IsOptional()
  @IsString()
  @MinLength(1)
  name?: string;

  @ApiPropertyOptional({
    example: 'Includes modern and traditional agriculture.',
  })
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ enum: [0, 1] })
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @IsEnum([0, 1])
  status?: 0 | 1;

  @ApiPropertyOptional({
    enum: ['0', '1'],
    description: 'Set to 1 to remove the existing icon',
  })
  @IsOptional()
  @IsIn(['0', '1', 0, 1])
  remove_icon?: string | number;
}
