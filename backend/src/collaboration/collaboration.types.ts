export interface ConnectedUser {
  socketId: string;
  userId: string;
  username: string;
  color: string;
  activeFileId: string | null;
  role: string;
}

export interface CodeChangePayload {
  projectId: string;
  fileId: string;
  content: string;
  version?: number;
}

export interface CursorMovePayload {
  projectId: string;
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

export interface ChatMessagePayload {
  projectId: string;
  message: string;
}
