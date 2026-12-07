import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import * as crypto from "crypto";
import { Repository } from "typeorm";
import { CollaboratorRole } from "../common/enums/collaborator-role.enum";
import { CreateFileDto } from "./dto/create-file.dto";
import { CreateProjectDto } from "./dto/create-project.dto";
import { UpdateFileDto } from "./dto/update-file.dto";
import { UpdateProjectDto } from "./dto/update-project.dto";
import { ProjectCollaborator } from "./entities/project-collaborator.entity";
import { ProjectFile } from "./entities/project-file.entity";
import { Project } from "./entities/project.entity";
import { STARTER_TEMPLATES } from "./templates/starter-templates";

function detectLanguage(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  const map: Record<string, string> = {
    ts: "typescript",
    tsx: "typescript",
    js: "javascript",
    jsx: "javascript",
    html: "html",
    htm: "html",
    css: "css",
    scss: "scss",
    json: "json",
    py: "python",
    md: "markdown",
    sql: "sql",
    yml: "yaml",
    yaml: "yaml",
    sh: "shell",
    go: "go",
    rs: "rust",
    java: "java",
    cpp: "cpp",
    c: "c",
  };
  return map[ext] || "plaintext";
}

@Injectable()
export class ProjectsService {
  constructor(
    @InjectRepository(Project)
    private readonly projectRepo: Repository<Project>,
    @InjectRepository(ProjectFile)
    private readonly fileRepo: Repository<ProjectFile>,
    @InjectRepository(ProjectCollaborator)
    private readonly collabRepo: Repository<ProjectCollaborator>,
  ) {}

  private generateShareToken(): string {
    return crypto.randomBytes(16).toString("hex");
  }

  async createProject(
    userId: string,
    dto: CreateProjectDto,
  ): Promise<Project | unknown> {
    const templateKey = dto.template || "web";
    const project = this.projectRepo.create({
      name: dto.name.trim(),
      description: dto.description?.trim() || "",
      template: templateKey,
      ownerId: userId,
      shareToken: this.generateShareToken(),
      isLiveShared: true,
    });

    const savedProject = await this.projectRepo.save(project);

    const ownerCollab = this.collabRepo.create({
      projectId: savedProject.id,
      userId,
      role: CollaboratorRole.OWNER,
    });
    await this.collabRepo.save(ownerCollab);

    const sourceFiles =
      dto.files && dto.files.length > 0
        ? dto.files.map((f) => ({
            name: f.name,
            path: f.path,
            language: f.language || detectLanguage(f.name),
            content: f.content,
          }))
        : STARTER_TEMPLATES[templateKey] || STARTER_TEMPLATES.web;

    const fileEntities = sourceFiles.map((f) =>
      this.fileRepo.create({
        projectId: savedProject.id,
        name: f.name,
        path: f.path,
        language: f.language,
        content: f.content,
      }),
    );
    await this.fileRepo.save(fileEntities);

    return this.getProjectById(savedProject.id, userId);
  }

  async listUserProjects(userId: string) {
    const memberships = await this.collabRepo.find({
      where: { userId },
      relations: ["project", "project.owner", "project.collaborators"],
      order: { joinedAt: "DESC" },
    });

    return memberships.map((m) => ({
      id: m.project.id,
      name: m.project.name,
      description: m.project.description,
      template: m.project.template,
      shareToken: m.project.shareToken,
      isLiveShared: m.project.isLiveShared,
      role: m.role,
      owner: {
        id: m.project.owner.id,
        username: m.project.owner.username,
        avatarColor: m.project.owner.avatarColor,
      },
      collaboratorCount: m.project.collaborators?.length || 1,
      updatedAt: m.project.updatedAt,
      createdAt: m.project.createdAt,
    }));
  }

  async assertAccess(
    projectId: string,
    userId: string,
    requireWrite = false,
  ): Promise<{ project: Project; membership: ProjectCollaborator }> {
    const project = await this.projectRepo.findOne({
      where: { id: projectId },
      relations: ["owner"],
    });
    if (!project) {
      throw new NotFoundException("Project not found");
    }

    const membership = await this.collabRepo.findOne({
      where: { projectId, userId },
    });

    if (!membership) {
      throw new ForbiddenException(
        "You do not have access to this coding space",
      );
    }

    if (requireWrite && membership.role === CollaboratorRole.VIEWER) {
      throw new ForbiddenException(
        "Viewers have read-only access to this project",
      );
    }

    return { project, membership };
  }

  async getProjectById(
    projectId: string,
    userId: string,
  ): Promise<Project | unknown> {
    await this.assertAccess(projectId, userId, false);

    const project = await this.projectRepo.findOne({
      where: { id: projectId },
      relations: ["owner", "files", "collaborators", "collaborators.user"],
      order: {
        files: { path: "ASC" },
      },
    });

    if (!project) {
      throw new NotFoundException("Project not found");
    }

    return {
      ...project,
      collaborators: project.collaborators.map((c) => ({
        id: c.id,
        userId: c.userId,
        role: c.role,
        joinedAt: c.joinedAt,
        user: {
          id: c.user.id,
          username: c.user.username,
          email: c.user.email,
          avatarColor: c.user.avatarColor,
        },
      })),
    };
  }

  async updateProject(
    projectId: string,
    userId: string,
    dto: UpdateProjectDto,
  ) {
    const { project, membership } = await this.assertAccess(
      projectId,
      userId,
      true,
    );
    if (membership.role !== CollaboratorRole.OWNER) {
      throw new ForbiddenException(
        "Only the project owner can modify project settings",
      );
    }

    if (dto.name !== undefined) project.name = dto.name.trim();
    if (dto.description !== undefined)
      project.description = dto.description.trim();
    if (dto.isLiveShared !== undefined) project.isLiveShared = dto.isLiveShared;

    await this.projectRepo.save(project);
    return this.getProjectById(projectId, userId);
  }

  async deleteProject(projectId: string, userId: string) {
    const { project, membership } = await this.assertAccess(
      projectId,
      userId,
      true,
    );
    if (membership.role !== CollaboratorRole.OWNER) {
      throw new ForbiddenException(
        "Only the project owner can delete this project",
      );
    }
    await this.projectRepo.remove(project);
    return { deleted: true, id: projectId };
  }

  async regenerateShareToken(projectId: string, userId: string) {
    const { project, membership } = await this.assertAccess(
      projectId,
      userId,
      true,
    );
    if (membership.role !== CollaboratorRole.OWNER) {
      throw new ForbiddenException(
        "Only the project owner can regenerate the share link",
      );
    }

    project.shareToken = this.generateShareToken();
    await this.projectRepo.save(project);
    return { shareToken: project.shareToken };
  }

  async joinByShareToken(shareToken: string, userId: string) {
    const project = await this.projectRepo.findOne({ where: { shareToken } });
    if (!project) {
      throw new NotFoundException("Invalid or expired share link");
    }

    if (!project.isLiveShared && project.ownerId !== userId) {
      throw new ForbiddenException(
        "Live sharing is currently disabled for this project",
      );
    }

    let membership = await this.collabRepo.findOne({
      where: { projectId: project.id, userId },
    });

    if (!membership) {
      membership = this.collabRepo.create({
        projectId: project.id,
        userId,
        role: CollaboratorRole.EDITOR,
      });
      await this.collabRepo.save(membership);
    }

    return {
      projectId: project.id,
      name: project.name,
      role: membership.role,
    };
  }

  async updateCollaboratorRole(
    projectId: string,
    ownerId: string,
    targetUserId: string,
    role: CollaboratorRole,
  ) {
    const { membership } = await this.assertAccess(projectId, ownerId, true);
    if (membership.role !== CollaboratorRole.OWNER) {
      throw new ForbiddenException(
        "Only the owner can change collaborator roles",
      );
    }
    if (role === CollaboratorRole.OWNER) {
      throw new BadRequestException("Cannot assign OWNER role");
    }

    const target = await this.collabRepo.findOne({
      where: { projectId, userId: targetUserId },
    });
    if (!target) {
      throw new NotFoundException("Collaborator not found");
    }
    if (target.role === CollaboratorRole.OWNER) {
      throw new BadRequestException("Cannot change owner role");
    }

    target.role = role;
    return this.collabRepo.save(target);
  }

  async removeCollaborator(
    projectId: string,
    ownerId: string,
    targetUserId: string,
  ) {
    const { membership } = await this.assertAccess(projectId, ownerId, true);
    if (membership.role !== CollaboratorRole.OWNER) {
      throw new ForbiddenException("Only the owner can remove collaborators");
    }

    const target = await this.collabRepo.findOne({
      where: { projectId, userId: targetUserId },
    });
    if (!target) {
      throw new NotFoundException("Collaborator not found");
    }
    if (target.role === CollaboratorRole.OWNER) {
      throw new BadRequestException("Cannot remove the project owner");
    }

    await this.collabRepo.remove(target);
    return { removed: true, userId: targetUserId };
  }

  async createFile(projectId: string, userId: string, dto: CreateFileDto) {
    await this.assertAccess(projectId, userId, true);

    const normalizedPath = dto.path.trim().replace(/^\/+/, "");
    const existing = await this.fileRepo.findOne({
      where: { projectId, path: normalizedPath },
    });
    if (existing) {
      throw new ConflictException(
        `A file at "${normalizedPath}" already exists`,
      );
    }

    const name =
      dto.name.trim() || normalizedPath.split("/").pop() || "untitled.txt";
    const file = this.fileRepo.create({
      projectId,
      name,
      path: normalizedPath,
      language: dto.language || detectLanguage(name),
      content: dto.content ?? "",
    });

    return this.fileRepo.save(file);
  }

  async updateFile(
    projectId: string,
    fileId: string,
    userId: string,
    dto: UpdateFileDto,
  ) {
    await this.assertAccess(projectId, userId, true);

    const file = await this.fileRepo.findOne({
      where: { id: fileId, projectId },
    });
    if (!file) {
      throw new NotFoundException("File not found");
    }

    if (dto.path !== undefined) {
      const normalizedPath = dto.path.trim().replace(/^\/+/, "");
      if (normalizedPath !== file.path) {
        const conflict = await this.fileRepo.findOne({
          where: { projectId, path: normalizedPath },
        });
        if (conflict) {
          throw new ConflictException(
            `A file at "${normalizedPath}" already exists`,
          );
        }
        file.path = normalizedPath;
        file.name =
          dto.name?.trim() || normalizedPath.split("/").pop() || file.name;
        file.language = dto.language || detectLanguage(file.name);
      }
    } else if (dto.name !== undefined) {
      file.name = dto.name.trim();
      file.language = dto.language || detectLanguage(file.name);
    }

    if (dto.language !== undefined) file.language = dto.language;
    if (dto.content !== undefined) file.content = dto.content;

    return this.fileRepo.save(file);
  }

  async saveFileContentDirect(
    projectId: string,
    fileId: string,
    content: string,
  ) {
    await this.fileRepo.update({ id: fileId, projectId }, { content });
  }

  async deleteFile(projectId: string, fileId: string, userId: string) {
    await this.assertAccess(projectId, userId, true);

    const file = await this.fileRepo.findOne({
      where: { id: fileId, projectId },
    });
    if (!file) {
      throw new NotFoundException("File not found");
    }

    await this.fileRepo.remove(file);
    return { deleted: true, fileId };
  }
}
