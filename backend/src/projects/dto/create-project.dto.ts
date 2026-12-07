import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class InitialFileDto {
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name: string;

  @IsString()
  @MinLength(1)
  @MaxLength(500)
  path: string;

  @IsString()
  @IsOptional()
  language?: string;

  @IsString()
  content: string;
}

export class CreateProjectDto {
  @ApiProperty({ example: 'Realtime Chat App' })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name: string;

  @ApiPropertyOptional({ example: 'Pair programming session for WebSocket chat' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @ApiPropertyOptional({ enum: ['web', 'typescript', 'python', 'blank'] })
  @IsOptional()
  @IsIn(['web', 'typescript', 'python', 'blank'])
  template?: string;

  @ApiPropertyOptional({ type: [InitialFileDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => InitialFileDto)
  files?: InitialFileDto[];
}
