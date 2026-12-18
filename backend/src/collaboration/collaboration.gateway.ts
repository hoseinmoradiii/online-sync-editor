import { Logger } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import {
  ConnectedSocket,
  MessageBody,
  OnGatewayConnection,
  OnGatewayDisconnect,
  SubscribeMessage,
  WebSocketGateway,
  WebSocketServer,
} from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { CollaboratorRole } from '../common/enums/collaborator-role.enum';
import { ProjectsService } from '../projects/projects.service';
import { UsersService } from '../users/users.service';
import {
  ChatMessagePayload,
  CodeChangePayload,
  CodeExecutedPayload,
  ConnectedUser,
  CursorMovePayload,
} from './collaboration.types';

interface AuthedSocket extends Socket {
  data: {
    userId: string;
    username: string;
    color: string;
    projectId?: string;
    role?: CollaboratorRole;
  };
}

@WebSocketGateway({
  namespace: '/collaboration',
  transports: ['websocket', 'polling'],
})
export class CollaborationGateway
  implements OnGatewayConnection, OnGatewayDisconnect
{
  @WebSocketServer()
  server: Server;

  private readonly logger = new Logger(CollaborationGateway.name);

  // projectId -> (socketId -> ConnectedUser)
  private readonly roomUsers = new Map<string, Map<string, ConnectedUser>>();

  // Debounced DB persistence timers keyed by `${projectId}:${fileId}`
  private readonly saveTimers = new Map<string, NodeJS.Timeout>();

  // Latest in-memory buffer for instant sync to late-joining users before debounce flushes
  private readonly fileBuffers = new Map<string, string>();

  constructor(
    private readonly jwtService: JwtService,
    private readonly usersService: UsersService,
    private readonly projectsService: ProjectsService,
  ) {}

  async handleConnection(client: AuthedSocket) {
    try {
      const token =
        (client.handshake.auth?.token as string) ||
        (client.handshake.headers.authorization?.replace('Bearer ', '') as string);

      if (!token) {
        client.disconnect(true);
        return;
      }

      const payload = this.jwtService.verify<{ sub: string }>(token);
      const user = await this.usersService.findById(payload.sub);
      if (!user) {
        client.disconnect(true);
        return;
      }

      client.data.userId = user.id;
      client.data.username = user.username;
      client.data.color = user.avatarColor;
    } catch (err) {
      this.logger.warn(`Rejected WebSocket connection: ${(err as Error).message}`);
      client.disconnect(true);
    }
  }

  handleDisconnect(client: AuthedSocket) {
    const projectId = client.data.projectId;
    if (!projectId) return;

    const usersMap = this.roomUsers.get(projectId);
    if (usersMap) {
      usersMap.delete(client.id);
      if (usersMap.size === 0) {
        this.roomUsers.delete(projectId);
      } else {
        this.broadcastRoomUsers(projectId);
      }
    }

    client.to(projectId).emit('cursor:removed', {
      socketId: client.id,
      userId: client.data.userId,
    });
  }

  @SubscribeMessage('project:join')
  async handleJoinProject(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() payload: { projectId: string; activeFileId?: string },
  ) {
    if (!client.data.userId) return { error: 'Unauthorized' };

    try {
      const { membership } = await this.projectsService.assertAccess(
        payload.projectId,
        client.data.userId,
        false,
      );

      if (client.data.projectId && client.data.projectId !== payload.projectId) {
        await client.leave(client.data.projectId);
        this.roomUsers.get(client.data.projectId)?.delete(client.id);
        this.broadcastRoomUsers(client.data.projectId);
      }

      client.data.projectId = payload.projectId;
      client.data.role = membership.role;
      await client.join(payload.projectId);

      if (!this.roomUsers.has(payload.projectId)) {
        this.roomUsers.set(payload.projectId, new Map());
      }

      this.roomUsers.get(payload.projectId)!.set(client.id, {
        socketId: client.id,
        userId: client.data.userId,
        username: client.data.username,
        color: client.data.color,
        activeFileId: payload.activeFileId || null,
        role: membership.role,
      });

      this.broadcastRoomUsers(payload.projectId);

      // Send any unsaved in-memory buffers for this project so late joiners see live state
      const pendingBuffers: Record<string, string> = {};
      for (const [key, content] of this.fileBuffers.entries()) {
        if (key.startsWith(`${payload.projectId}:`)) {
          const fileId = key.split(':')[1];
          pendingBuffers[fileId] = content;
        }
      }

      return {
        joined: true,
        role: membership.role,
        users: Array.from(this.roomUsers.get(payload.projectId)!.values()),
        pendingBuffers,
      };
    } catch (err) {
      return { error: (err as Error).message };
    }
  }

  @SubscribeMessage('project:leave')
  async handleLeaveProject(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() payload: { projectId: string },
  ) {
    await client.leave(payload.projectId);
    this.roomUsers.get(payload.projectId)?.delete(client.id);
    this.broadcastRoomUsers(payload.projectId);
    client.data.projectId = undefined;
  }

  @SubscribeMessage('file:focus')
  handleFileFocus(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() payload: { projectId: string; fileId: string },
  ) {
    const user = this.roomUsers.get(payload.projectId)?.get(client.id);
    if (user) {
      user.activeFileId = payload.fileId;
      this.broadcastRoomUsers(payload.projectId);
    }
  }

  @SubscribeMessage('code:change')
  handleCodeChange(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() payload: CodeChangePayload,
  ) {
    if (!client.data.userId || client.data.projectId !== payload.projectId) {
      return;
    }
    if (client.data.role === CollaboratorRole.VIEWER) {
      return;
    }

    // Immediately broadcast to all other collaborators in the room
    client.to(payload.projectId).emit('code:updated', {
      fileId: payload.fileId,
      content: payload.content,
      version: payload.version,
      senderSocketId: client.id,
      senderUserId: client.data.userId,
      senderUsername: client.data.username,
    });

    // Debounce PostgreSQL persistence (800ms) while keeping live buffer updated
    const bufferKey = `${payload.projectId}:${payload.fileId}`;
    this.fileBuffers.set(bufferKey, payload.content);

    const existingTimer = this.saveTimers.get(bufferKey);
    if (existingTimer) {
      clearTimeout(existingTimer);
    }

    const timer = setTimeout(async () => {
      try {
        const latestContent = this.fileBuffers.get(bufferKey);
        if (latestContent !== undefined) {
          await this.projectsService.saveFileContentDirect(
            payload.projectId,
            payload.fileId,
            latestContent,
          );
          this.fileBuffers.delete(bufferKey);
          this.server.to(payload.projectId).emit('code:saved', {
            fileId: payload.fileId,
            savedAt: new Date().toISOString(),
          });
        }
      } catch (err) {
        this.logger.error(`Failed to persist file ${payload.fileId}: ${(err as Error).message}`);
      } finally {
        this.saveTimers.delete(bufferKey);
      }
    }, 800);

    this.saveTimers.set(bufferKey, timer);
  }

  @SubscribeMessage('code:executed')
  handleCodeExecuted(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() payload: CodeExecutedPayload,
  ) {
    if (!client.data.userId || client.data.projectId !== payload.projectId) {
      return;
    }

    client.to(payload.projectId).emit('code:executed', {
      fileId: payload.fileId,
      fileName: payload.fileName,
      language: payload.language,
      stdout: payload.stdout,
      stderr: payload.stderr,
      exitCode: payload.exitCode,
      executionTimeMs: payload.executionTimeMs,
      timedOut: payload.timedOut,
      truncated: payload.truncated,
      ranAt: payload.ranAt,
      ranBy: client.data.username,
      ranByColor: client.data.color,
    });
  }

  @SubscribeMessage('cursor:move')
  handleCursorMove(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() payload: CursorMovePayload,
  ) {
    if (!client.data.userId || client.data.projectId !== payload.projectId) {
      return;
    }

    client.to(payload.projectId).emit('cursor:updated', {
      socketId: client.id,
      userId: client.data.userId,
      username: client.data.username,
      color: client.data.color,
      fileId: payload.fileId,
      position: payload.position,
      selection: payload.selection,
    });
  }

  @SubscribeMessage('file:created')
  handleFileCreated(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() payload: { projectId: string; file: Record<string, unknown> },
  ) {
    if (client.data.projectId !== payload.projectId) return;
    client.to(payload.projectId).emit('file:created', payload.file);
  }

  @SubscribeMessage('file:renamed')
  handleFileRenamed(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() payload: { projectId: string; file: Record<string, unknown> },
  ) {
    if (client.data.projectId !== payload.projectId) return;
    client.to(payload.projectId).emit('file:renamed', payload.file);
  }

  @SubscribeMessage('file:deleted')
  handleFileDeleted(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() payload: { projectId: string; fileId: string },
  ) {
    if (client.data.projectId !== payload.projectId) return;
    client.to(payload.projectId).emit('file:deleted', { fileId: payload.fileId });
  }

  @SubscribeMessage('chat:message')
  handleChatMessage(
    @ConnectedSocket() client: AuthedSocket,
    @MessageBody() payload: ChatMessagePayload,
  ) {
    if (!client.data.userId || client.data.projectId !== payload.projectId) {
      return;
    }
    const text = payload.message?.trim();
    if (!text) return;

    this.server.to(payload.projectId).emit('chat:message', {
      id: `${Date.now()}-${client.id}`,
      userId: client.data.userId,
      username: client.data.username,
      color: client.data.color,
      message: text.slice(0, 1000),
      sentAt: new Date().toISOString(),
    });
  }

  private broadcastRoomUsers(projectId: string) {
    const users = Array.from(this.roomUsers.get(projectId)?.values() ?? []);
    this.server.to(projectId).emit('room:users', users);
  }
}
