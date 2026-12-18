'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  MessageSquare,
  Play,
  Share2,
  Terminal,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { Socket } from 'socket.io-client';
import { ChatPanel } from '@/components/ChatPanel';
import { CodeEditor } from '@/components/CodeEditor';
import { CollaboratorsBar } from '@/components/CollaboratorsBar';
import { FileTree } from '@/components/FileTree';
import { LivePreview } from '@/components/LivePreview';
import { RunOutputPanel } from '@/components/RunOutputPanel';
import { ShareModal } from '@/components/ShareModal';
import { useAuth } from '@/context/AuthContext';
import { api, extractErrorMessage } from '@/lib/api';
import { isRunnableLanguage, isWebPreviewLanguage } from '@/lib/language';
import { createCollaborationSocket } from '@/lib/socket';
import {
  ChatMessage,
  CollaboratorRole,
  ExecutionResult,
  OnlineUser,
  ProjectDetail,
  ProjectFile,
  RemoteCursor,
} from '@/types';

export default function LiveProjectPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [project, setProject] = useState<ProjectDetail | null>(null);
  const [files, setFiles] = useState<ProjectFile[]>([]);
  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [onlineUsers, setOnlineUsers] = useState<OnlineUser[]>([]);
  const [remoteCursors, setRemoteCursors] = useState<Record<string, RemoteCursor>>({});
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [myRole, setMyRole] = useState<CollaboratorRole>('EDITOR');
  const [connected, setConnected] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');
  const [showShare, setShowShare] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [showChat, setShowChat] = useState(false);
  const [showOutput, setShowOutput] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [runResult, setRunResult] = useState<ExecutionResult | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [stdin, setStdin] = useState('');
  const [error, setError] = useState<string | null>(null);

  const socketRef = useRef<Socket | null>(null);
  const versionRef = useRef(0);

  const loadProject = useCallback(async () => {
    try {
      const { data } = await api.get<ProjectDetail>(`/projects/${id}`);
      setProject(data);
      setFiles(data.files);
      setActiveFileId((prev) => prev || data.files[0]?.id || null);

      const me = data.collaborators.find((c) => c.userId === user?.id);
      if (me) setMyRole(me.role);
    } catch (err) {
      setError(extractErrorMessage(err, 'Unable to load project'));
    }
  }, [id, user?.id]);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push(`/login?redirect=/projects/${id}`);
      return;
    }
    if (user) {
      loadProject();
    }
  }, [authLoading, user, id, router, loadProject]);

  // Real-time Socket.IO connection
  useEffect(() => {
    if (!user || !project) return;

    const socket = createCollaborationSocket();
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      socket.emit(
        'project:join',
        { projectId: project.id, activeFileId },
        (res: {
          users?: OnlineUser[];
          role?: CollaboratorRole;
          pendingBuffers?: Record<string, string>;
        }) => {
          if (res?.users) setOnlineUsers(res.users);
          if (res?.role) setMyRole(res.role);
          if (res?.pendingBuffers && Object.keys(res.pendingBuffers).length > 0) {
            setFiles((prev) =>
              prev.map((f) =>
                res.pendingBuffers?.[f.id] !== undefined
                  ? { ...f, content: res.pendingBuffers[f.id] }
                  : f,
              ),
            );
          }
        },
      );
    });

    socket.on('disconnect', () => {
      setConnected(false);
    });

    socket.on('room:users', (users: OnlineUser[]) => {
      setOnlineUsers(users);
    });

    socket.on(
      'code:updated',
      (payload: { fileId: string; content: string; senderSocketId: string }) => {
        setFiles((prev) =>
          prev.map((f) =>
            f.id === payload.fileId ? { ...f, content: payload.content } : f,
          ),
        );
      },
    );

    socket.on('code:saved', () => {
      setSaveStatus('saved');
    });

    socket.on('code:executed', (payload: ExecutionResult) => {
      setRunError(null);
      setRunResult(payload);
      setShowOutput(true);
    });

    socket.on('cursor:updated', (cursor: RemoteCursor) => {
      setRemoteCursors((prev) => ({ ...prev, [cursor.socketId]: cursor }));
    });

    socket.on('cursor:removed', ({ socketId }: { socketId: string }) => {
      setRemoteCursors((prev) => {
        const next = { ...prev };
        delete next[socketId];
        return next;
      });
    });

    socket.on('file:created', (newFile: ProjectFile) => {
      setFiles((prev) =>
        prev.some((f) => f.id === newFile.id) ? prev : [...prev, newFile],
      );
    });

    socket.on('file:renamed', (updatedFile: ProjectFile) => {
      setFiles((prev) =>
        prev.map((f) => (f.id === updatedFile.id ? updatedFile : f)),
      );
    });

    socket.on('file:deleted', ({ fileId }: { fileId: string }) => {
      setFiles((prev) => prev.filter((f) => f.id !== fileId));
    });

    socket.on('chat:message', (msg: ChatMessage) => {
      setChatMessages((prev) => [...prev.slice(-199), msg]);
    });

    return () => {
      socket.emit('project:leave', { projectId: project.id });
      socket.disconnect();
      socketRef.current = null;
    };
  }, [user, project?.id]);

  const activeFile = files.find((f) => f.id === activeFileId) ?? files[0] ?? null;
  const isReadOnly = myRole === 'VIEWER';
  const isOwner = project?.ownerId === user?.id;

  const handleRunCode = useCallback(async () => {
    if (!activeFile || !project || isRunning) return;

    if (isWebPreviewLanguage(activeFile.language)) {
      setShowPreview(true);
      return;
    }

    setShowOutput(true);
    setRunError(null);

    if (!isRunnableLanguage(activeFile.language)) {
      setRunResult(null);
      setRunError(
        `Cannot execute "${activeFile.name}" (${activeFile.language}). Supported runnable languages: JavaScript, TypeScript, Python, C, C++, and Shell. Use Preview for HTML/CSS.`,
      );
      return;
    }

    setIsRunning(true);
    try {
      const siblingFiles = files
        .filter((f) => f.id !== activeFile.id)
        .map((f) => ({ path: f.path, content: f.content }));

      const { data } = await api.post<ExecutionResult>('/execution/run', {
        language: activeFile.language,
        code: activeFile.content,
        entryFile: activeFile.path,
        stdin,
        files: siblingFiles,
      });

      const enriched: ExecutionResult = {
        ...data,
        fileId: activeFile.id,
        fileName: activeFile.name,
        ranBy: user?.username,
        ranByColor: user?.avatarColor,
      };
      setRunResult(enriched);

      socketRef.current?.emit('code:executed', {
        projectId: project.id,
        fileId: activeFile.id,
        fileName: activeFile.name,
        language: data.language,
        stdout: data.stdout,
        stderr: data.stderr,
        exitCode: data.exitCode,
        executionTimeMs: data.executionTimeMs,
        timedOut: data.timedOut,
        truncated: data.truncated,
        ranAt: data.ranAt,
      });
    } catch (err) {
      setRunResult(null);
      setRunError(extractErrorMessage(err, 'Failed to execute code on server'));
    } finally {
      setIsRunning(false);
    }
  }, [activeFile, project, isRunning, files, stdin, user?.username, user?.avatarColor]);

  // Keyboard shortcut: Ctrl/Cmd + Enter runs the active file
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        handleRunCode();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRunCode]);

  const handleSelectFile = (file: ProjectFile) => {
    setActiveFileId(file.id);
    if (project && socketRef.current) {
      socketRef.current.emit('file:focus', {
        projectId: project.id,
        fileId: file.id,
      });
    }
  };

  const handleCodeChange = (content: string) => {
    if (!activeFile || !project || isReadOnly) return;

    setFiles((prev) =>
      prev.map((f) => (f.id === activeFile.id ? { ...f, content } : f)),
    );
    setSaveStatus('saving');
    versionRef.current += 1;

    socketRef.current?.emit('code:change', {
      projectId: project.id,
      fileId: activeFile.id,
      content,
      version: versionRef.current,
    });
  };

  const handleCursorMove = (
    position: { lineNumber: number; column: number },
    selection?: {
      startLineNumber: number;
      startColumn: number;
      endLineNumber: number;
      endColumn: number;
    },
  ) => {
    if (!activeFile || !project) return;
    socketRef.current?.emit('cursor:move', {
      projectId: project.id,
      fileId: activeFile.id,
      position,
      selection,
    });
  };

  const handleCreateFile = async (path: string) => {
    if (!project) return;
    const cleanPath = path.replace(/^\/+/, '');
    const name = cleanPath.split('/').pop() || cleanPath;
    const { data } = await api.post<ProjectFile>(`/projects/${project.id}/files`, {
      name,
      path: cleanPath,
      content: '',
    });
    setFiles((prev) => [...prev, data]);
    setActiveFileId(data.id);
    socketRef.current?.emit('file:created', { projectId: project.id, file: data });
  };

  const handleRenameFile = async (fileId: string, newPath: string) => {
    if (!project) return;
    const cleanPath = newPath.replace(/^\/+/, '');
    const name = cleanPath.split('/').pop() || cleanPath;
    const { data } = await api.patch<ProjectFile>(
      `/projects/${project.id}/files/${fileId}`,
      { name, path: cleanPath },
    );
    setFiles((prev) => prev.map((f) => (f.id === fileId ? data : f)));
    socketRef.current?.emit('file:renamed', { projectId: project.id, file: data });
  };

  const handleDeleteFile = async (fileId: string) => {
    if (!project) return;
    await api.delete(`/projects/${project.id}/files/${fileId}`);
    const remaining = files.filter((f) => f.id !== fileId);
    setFiles(remaining);
    if (activeFileId === fileId) {
      setActiveFileId(remaining[0]?.id ?? null);
    }
    socketRef.current?.emit('file:deleted', { projectId: project.id, fileId });
  };

  const handleSendChat = (message: string) => {
    if (!project) return;
    socketRef.current?.emit('chat:message', { projectId: project.id, message });
  };

  if (error) {
    return (
      <div className="min-h-screen bg-ide-bg flex flex-col items-center justify-center p-6 text-center space-y-4">
        <p className="text-red-400 text-sm">{error}</p>
        <Link
          href="/dashboard"
          className="px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-semibold"
        >
          Back to Dashboard
        </Link>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="min-h-screen bg-ide-bg flex items-center justify-center text-slate-400 text-sm">
        Connecting to coding space...
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col bg-ide-bg overflow-hidden">
      {/* Top IDE Toolbar */}
      <header className="h-12 border-b border-ide-border bg-ide-panel px-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <Link
            href="/dashboard"
            className="p-1.5 rounded hover:bg-ide-hover text-slate-400 hover:text-white"
            title="Back to Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </Link>
          <div className="min-w-0">
            <h1 className="text-sm font-semibold text-white truncate">{project.name}</h1>
          </div>

          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-medium flex items-center gap-1 ${
              connected
                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
            }`}
          >
            {connected ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
            {connected ? 'Live' : 'Reconnecting'}
          </span>

          <span className="hidden md:flex items-center gap-1 text-[11px] text-slate-400">
            <CheckCircle2 className="w-3.5 h-3.5 text-slate-500" />
            {saveStatus === 'saving' ? 'Syncing...' : 'Saved'}
          </span>

          {isReadOnly && (
            <span className="px-2 py-0.5 rounded bg-slate-800 text-[10px] text-amber-300">
              VIEW ONLY
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <CollaboratorsBar users={onlineUsers} />

          <button
            onClick={handleRunCode}
            disabled={!activeFile || isRunning}
            className="px-3 py-1.5 rounded-md text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white flex items-center gap-1.5"
            title="Run active file (Ctrl/Cmd + Enter)"
          >
            {isRunning ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Play className="w-3.5 h-3.5 fill-current" />
            )}
            Run
          </button>

          <button
            onClick={() => setShowOutput((v) => !v)}
            className="px-2.5 py-1.5 rounded-md text-xs bg-ide-hover hover:bg-slate-700 text-slate-200 border border-ide-border flex items-center gap-1.5"
            title="Toggle Output panel"
          >
            <Terminal className="w-3.5 h-3.5" />
            Output
          </button>

          <button
            onClick={() => setShowPreview((v) => !v)}
            className="px-2.5 py-1.5 rounded-md text-xs bg-ide-hover hover:bg-slate-700 text-slate-200 border border-ide-border flex items-center gap-1.5"
          >
            {showPreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            Preview
          </button>

          <button
            onClick={() => setShowChat((v) => !v)}
            className="px-2.5 py-1.5 rounded-md text-xs bg-ide-hover hover:bg-slate-700 text-slate-200 border border-ide-border flex items-center gap-1.5"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            Chat
          </button>

          <button
            onClick={() => setShowShare(true)}
            className="px-3 py-1.5 rounded-md text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1.5"
          >
            <Share2 className="w-3.5 h-3.5" />
            Share
          </button>
        </div>
      </header>

      {/* Main IDE Workspace */}
      <div className="flex-1 flex min-h-0">
        <FileTree
          files={files}
          activeFileId={activeFile?.id ?? null}
          readOnly={isReadOnly}
          onSelect={handleSelectFile}
          onCreate={handleCreateFile}
          onRename={handleRenameFile}
          onDelete={handleDeleteFile}
        />

        <div className="flex-1 flex flex-col min-w-0 min-h-0">
          {activeFile && (
            <div className="h-9 bg-ide-bg border-b border-ide-border px-4 flex items-center justify-between text-xs text-slate-400">
              <span className="font-mono text-slate-200">{activeFile.path}</span>
              <span className="uppercase text-[10px]">{activeFile.language}</span>
            </div>
          )}

          {activeFile ? (
            <CodeEditor
              fileId={activeFile.id}
              language={activeFile.language}
              value={activeFile.content}
              readOnly={isReadOnly}
              remoteCursors={Object.values(remoteCursors)}
              onChange={handleCodeChange}
              onCursorMove={handleCursorMove}
            />
          ) : (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-500">
              Select or create a file to start coding.
            </div>
          )}

          {showOutput && (
            <RunOutputPanel
              activeFileName={activeFile?.name ?? null}
              activeLanguage={activeFile?.language ?? null}
              isRunning={isRunning}
              result={runResult}
              error={runError}
              stdin={stdin}
              onStdinChange={setStdin}
              onRun={handleRunCode}
              onClear={() => {
                setRunResult(null);
                setRunError(null);
              }}
              onClose={() => setShowOutput(false)}
            />
          )}
        </div>

        {showPreview && <LivePreview files={files} activeFile={activeFile} />}
        {showChat && <ChatPanel messages={chatMessages} onSend={handleSendChat} />}
      </div>

      {showShare && (
        <ShareModal
          project={project}
          isOwner={isOwner}
          onClose={() => setShowShare(false)}
          onUpdated={(updated) => setProject(updated)}
        />
      )}
    </div>
  );
}
