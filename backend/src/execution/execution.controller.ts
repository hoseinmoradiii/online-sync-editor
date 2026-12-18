import { Body, Controller, Get, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ExecuteCodeDto } from './dto/execute-code.dto';
import { ExecutionService } from './execution.service';

@ApiTags('Execution')
@Controller('execution')
export class ExecutionController {
  constructor(private readonly executionService: ExecutionService) {}

  @Get('runtimes')
  @ApiOperation({ summary: 'List available code execution runtimes on the server' })
  getRuntimes() {
    return {
      runtimes: this.executionService.getAvailableRuntimes(),
    };
  }

  @Post('run')
  @ApiOperation({ summary: 'Execute code in an isolated temporary directory with timeout' })
  runCode(@Body() dto: ExecuteCodeDto) {
    return this.executionService.execute(dto);
  }
}
