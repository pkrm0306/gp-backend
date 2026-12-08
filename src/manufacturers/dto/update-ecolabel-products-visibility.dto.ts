import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsBoolean } from 'class-validator';

export class UpdateEcolabelProductsVisibilityDto {
  @ApiProperty({
    description:
      'When false, hide this manufacturer’s products from public ecolabelled product APIs. Manufacturer listing is unchanged. Manual toggle sets an admin override.',
    example: true,
  })
  @Transform(({ value }) => {
    if (value === true || value === 1 || value === '1' || value === 'true') {
      return true;
    }
    if (value === false || value === 0 || value === '0' || value === 'false') {
      return false;
    }
    return value;
  })
  @IsBoolean()
  ecolabelProductsVisible!: boolean;
}
