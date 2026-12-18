export interface User {
  id: string;
  email: string;
  username: string;
  avatarColor: string;
}

export type CollaboratorRole = 'OWNER' | 'EDITOR' | 'VIEWER';

export interface ProjectFile {
  id: string;
  projectId?: string;
  name: string;
  path: string;
  language: string;
  content: string;
  updatedAt?: string;
}

export interface ProjectCollaborator {
  id: string;
  userId: string;
  role: CollaboratorRole;
  joinedAt: string;
  user: User;
}

export interface ProjectSummary {
  id: string;
  name: string;
  description: string;
  template: string;
  shareToken: string;
  isLiveShared: boolean;
  role: CollaboratorRole;
  owner: {
    id: string;
    username: string;
    avatarColor: string;
  };
  collaboratorCount: number;
  updatedAt: string;
  createdAt: string;
}

export interface ProjectDetail {
  id: string;
  name: string;
  description: string;
  template: string;
  shareToken: string;
  isLiveShared: boolean;
  ownerId: string;
  owner: User;
  files: ProjectFile[];
  collaborators: ProjectCollaborator[];
  createdAt: string;
  updatedAt: string;
}

export interface OnlineUser {
  socketId: string;
  userId: string;
  username: string;
  color: string;
  activeFileId: string | null;
  role: CollaboratorRole;
}

export interface RemoteCursor {
  socketId: string;
  userId: string;
  username: string;
  color: string;
  fileId: string;
  position: {
    lineNumber: number;
    column: number;
  };
  selection?: {
    startLineNumber: number;
    startColumn: number;
    endLineNumber: number;
    endColumn: number;
  };
}

export interface ChatMessage {
  id: string;
  userId: string;
  username: string;
  color: string;
  message: string;
  sentAt: string;
}

export interface RuntimeInfo {
  id: string;
  label: string;
  available: boolean;
  version?: string;
}

export interface ExecutionResult {
  fileId?: string;
  fileName?: string;
  language: string;
  stdout: string;
  stderr: string;
  exitCode: number | null;
  executionTimeMs: number;
  timedOut: boolean;
  truncated?: boolean;
  ranAt: string;
  ranBy?: string;
  ranByColor?: string;
}
