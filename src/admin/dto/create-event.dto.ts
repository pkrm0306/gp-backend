import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import {
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
} from 'class-validator';
import {
  EVENT_FORMATS,
  EventFormat,
} from '../../events/schemas/event.schema';
import { normalizeEventFormatInput } from '../../events/utils/event-detail-sections.util';

export class CreateEventDto {
  @ApiProperty({ example: 'Green Summit 2026' })
  @IsString()
  @IsNotEmpty()
  @Transform(({ value }) => String(value ?? '').trim())
  @Length(2, 120)
  eventName: string;

  @ApiProperty({
    example: '2026-04-08',
    description: 'Event start date (ISO YYYY-MM-DD or DD-MM-YYYY).',
  })
  @IsString()
  @IsNotEmpty()
  @Transform(({ value }) => String(value ?? '').trim())
  eventStartDate: string;

  @ApiProperty({
    example: '2026-04-10',
    description: 'Event end date (ISO YYYY-MM-DD or DD-MM-YYYY).',
  })
  @IsString()
  @IsNotEmpty()
  @Transform(({ value }) => String(value ?? '').trim())
  eventEndDate: string;

  @ApiPropertyOptional({
    example: '2026-04-08',
    description: 'Legacy alias of eventStartDate.',
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) =>
    value === undefined || value === null ? undefined : String(value).trim(),
  )
  eventDate?: string;

  @ApiPropertyOptional({ example: '10:00 AM' })
  @IsOptional()
  @IsString()
  @Transform(({ value }) =>
    value === undefined || value === null ? undefined : String(value).trim(),
  )
  eventStartTime?: string;

  @ApiPropertyOptional({ example: '05:00 PM' })
  @IsOptional()
  @IsString()
  @Transform(({ value }) =>
    value === undefined || value === null ? undefined : String(value).trim(),
  )
  eventEndTime?: string;

  @ApiPropertyOptional({ example: 'Chennai' })
  @IsOptional()
  @IsString()
  @Transform(({ value }) =>
    value === undefined || value === null ? undefined : String(value).trim(),
  )
  eventLocation?: string;

  @ApiProperty({
    enum: EVENT_FORMATS,
    isArray: true,
    example: ['inperson', 'online'],
    description:
      'Event format checkbox multiselect (at least one required): inperson and/or online. Send as JSON array, repeated form fields, or comma-separated.',
  })
  @Transform(({ value }) => normalizeEventFormatInput(value))
  @IsArray()
  @ArrayMinSize(1, { message: 'format must include at least one of inperson or online' })
  @ArrayUnique()
  @IsIn([...EVENT_FORMATS], { each: true })
  format: EventFormat[];

  @ApiPropertyOptional({ example: '<p>Eco-labelled products summit</p>' })
  @IsOptional()
  @IsString()
  eventDescription?: string;

  @ApiPropertyOptional({ example: 'Priya' })
  @IsOptional()
  @IsString()
  @Transform(({ value }) =>
    value === undefined || value === null ? undefined : String(value).trim(),
  )
  contactPersonName?: string;

  @ApiPropertyOptional({ example: 'Manager' })
  @IsOptional()
  @IsString()
  @Transform(({ value }) =>
    value === undefined || value === null ? undefined : String(value).trim(),
  )
  contactPersonDesignation?: string;

  @ApiPropertyOptional({ example: 'priya@example.com' })
  @IsOptional()
  @IsEmail()
  @Transform(({ value }) =>
    value === undefined || value === null
      ? undefined
      : String(value).trim().toLowerCase(),
  )
  contactPersonEmail?: string;

  @ApiPropertyOptional({ example: '9876543210' })
  @IsOptional()
  @IsString()
  @Transform(({ value }) =>
    value === undefined || value === null ? undefined : String(value).trim(),
  )
  contactPersonPhone?: string;

  @ApiPropertyOptional({
    example:
      'https://cam.mycii.in/OR/OnlineRegistrationLogin.html?EventId=E000069218',
    description: 'External registration link for the event',
  })
  @IsOptional()
  @IsString()
  @Transform(({ value }) =>
    value === undefined || value === null ? undefined : String(value).trim(),
  )
  registrationLink?: string;
}
