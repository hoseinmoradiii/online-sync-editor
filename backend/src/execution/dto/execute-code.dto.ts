import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsArray,
  IsOptional,
  IsString,
  MaxLength,
  ValidateNested,
} from 'class-validator';

export class ExecutionFileDto {
  @ApiProperty({ example: 'helper.py' })
  @IsString()
  @MaxLength(200)
  path: string;

  @ApiProperty({ example: 'def greet(name): return f"Hi {name}"' })
  @IsString()
  @MaxLength(200_000)
  content: string;
}

export class ExecuteCodeDto {
  @ApiProperty({
    example: 'python',
    description: 'Language identifier: javascript, typescript, python, c, cpp, shell',
  })
  @IsString()
  @MaxLength(32)
  language: string;

  @ApiProperty({
    example: 'print("Hello from CodeSync!")',
    description: 'Source code of the entry file to execute',
  })
  @IsString()
  @MaxLength(200_000)
  code: string;

  @ApiPropertyOptional({
    example: 'main.py',
    description: 'Optional entry filename/path (used when multi-file context is passed)',
  })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  entryFile?: string;

  @ApiPropertyOptional({
    example: 'Alice\n',
    description: 'Optional standard input passed to the program',
  })
  @IsOptional()
  @IsString()
  @MaxLength(50_000)
  stdin?: string;

  @ApiPropertyOptional({
    type: [ExecutionFileDto],
    description: 'Optional sibling project files written into the temp sandbox',
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ExecutionFileDto)
  files?: ExecutionFileDto[];
}
