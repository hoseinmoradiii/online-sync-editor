import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateFileDto {
  @ApiProperty({ example: 'utils.ts' })
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  name: string;

  @ApiProperty({ example: 'src/utils.ts' })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  path: string;

  @ApiPropertyOptional({ example: 'typescript' })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  language?: string;

  @ApiPropertyOptional({ example: '' })
  @IsOptional()
  @IsString()
  content?: string;
}
