import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import {
  AuthUserPayload,
  CurrentUser,
} from '../common/decorators/current-user.decorator';
import { CreateFileDto } from './dto/create-file.dto';
import { CreateProjectDto } from './dto/create-project.dto';
import { UpdateCollaboratorDto } from './dto/update-collaborator.dto';
import { UpdateFileDto } from './dto/update-file.dto';
import { UpdateProjectDto } from './dto/update-project.dto';
import { ProjectsService } from './projects.service';

@ApiTags('Projects')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('projects')
export class ProjectsController {
  constructor(private readonly projectsService: ProjectsService) {}

  @Post()
  create(@CurrentUser() user: AuthUserPayload, @Body() dto: CreateProjectDto) {
    return this.projectsService.createProject(user.userId, dto);
  }

  @Get()
  list(@CurrentUser() user: AuthUserPayload) {
    return this.projectsService.listUserProjects(user.userId);
  }

  @Post('join/:shareToken')
  joinByLink(
    @CurrentUser() user: AuthUserPayload,
    @Param('shareToken') shareToken: string,
  ) {
    return this.projectsService.joinByShareToken(shareToken, user.userId);
  }

  @Get(':id')
  findOne(@CurrentUser() user: AuthUserPayload, @Param('id') id: string) {
    return this.projectsService.getProjectById(id, user.userId);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUserPayload,
    @Param('id') id: string,
    @Body() dto: UpdateProjectDto,
  ) {
    return this.projectsService.updateProject(id, user.userId, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUserPayload, @Param('id') id: string) {
    return this.projectsService.deleteProject(id, user.userId);
  }

  @Post(':id/share/regenerate')
  regenerateShare(
    @CurrentUser() user: AuthUserPayload,
    @Param('id') id: string,
  ) {
    return this.projectsService.regenerateShareToken(id, user.userId);
  }

  @Patch(':id/collaborators/:targetUserId')
  updateCollaborator(
    @CurrentUser() user: AuthUserPayload,
    @Param('id') id: string,
    @Param('targetUserId') targetUserId: string,
    @Body() dto: UpdateCollaboratorDto,
  ) {
    return this.projectsService.updateCollaboratorRole(
      id,
      user.userId,
      targetUserId,
      dto.role,
    );
  }

  @Delete(':id/collaborators/:targetUserId')
  removeCollaborator(
    @CurrentUser() user: AuthUserPayload,
    @Param('id') id: string,
    @Param('targetUserId') targetUserId: string,
  ) {
    return this.projectsService.removeCollaborator(id, user.userId, targetUserId);
  }

  @Post(':id/files')
  createFile(
    @CurrentUser() user: AuthUserPayload,
    @Param('id') id: string,
    @Body() dto: CreateFileDto,
  ) {
    return this.projectsService.createFile(id, user.userId, dto);
  }

  @Patch(':id/files/:fileId')
  updateFile(
    @CurrentUser() user: AuthUserPayload,
    @Param('id') id: string,
    @Param('fileId') fileId: string,
    @Body() dto: UpdateFileDto,
  ) {
    return this.projectsService.updateFile(id, fileId, user.userId, dto);
  }

  @Delete(':id/files/:fileId')
  deleteFile(
    @CurrentUser() user: AuthUserPayload,
    @Param('id') id: string,
    @Param('fileId') fileId: string,
  ) {
    return this.projectsService.deleteFile(id, fileId, user.userId);
  }
}
