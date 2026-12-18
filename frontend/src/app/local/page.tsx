'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CloudUpload,
  Download,
  Eye,
  EyeOff,
  Laptop,
  Loader2,
  Play,
  Terminal,
} from 'lucide-react';
import { CodeEditor } from '@/components/CodeEditor';
import { FileTree } from '@/components/FileTree';
import { LivePreview } from '@/components/LivePreview';
import { Navbar } from '@/components/Navbar';
import { RunOutputPanel } from '@/components/RunOutputPanel';
import { useAuth } from '@/context/AuthContext';
import { api, extractErrorMessage } from '@/lib/api';
import {
  detectLanguage,
  isRunnableLanguage,
  isWebPreviewLanguage,
} from '@/lib/language';
import {
  loadLocalWorkspace,
  LocalWorkspace,
  saveLocalWorkspace,
} from '@/lib/local-storage';
import { ExecutionResult, ProjectFile } from '@/types';

export default function LocalCodingPage() {
  const { user } = useAuth();
  const router = useRouter();
  const [workspace, setWorkspace] = useState<LocalWorkspace | null>(null);
  const [activeFileId, setActiveFileId] = useState<string | null>(null);
  const [showPreview, setShowPreview] = useState(true);
  const [showOutput, setShowOutput] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [runResult, setRunResult] = useState<ExecutionResult | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [stdin, setStdin] = useState('');
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    const loaded = loadLocalWorkspace();
    setWorkspace(loaded);
    setActiveFileId(loaded.files[0]?.id ?? null);
  }, []);

  const updateWorkspace = (next: LocalWorkspace) => {
    setWorkspace(next);
    saveLocalWorkspace(next);
  };

  const activeFile = workspace
    ? workspace.files.find((f) => f.id === activeFileId) ?? workspace.files[0] ?? null
    : null;

  const handleRunCode = useCallback(async () => {
    if (!activeFile || !workspace || isRunning) return;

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
      const siblingFiles = workspace.files
        .filter((f) => f.id !== activeFile.id)
        .map((f) => ({ path: f.path, content: f.content }));

      const { data } = await api.post<ExecutionResult>('/execution/run', {
        language: activeFile.language,
        code: activeFile.content,
        entryFile: activeFile.path,
        stdin,
        files: siblingFiles,
      });

      setRunResult({
        ...data,
        fileId: activeFile.id,
        fileName: activeFile.name,
      });
    } catch (err) {
      setRunResult(null);
      setRunError(
        extractErrorMessage(
          err,
          'Could not reach the execution backend. Make sure the backend is running, or use Preview for HTML/CSS/JS.',
        ),
      );
    } finally {
      setIsRunning(false);
    }
  }, [activeFile, workspace, isRunning, stdin]);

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

  if (!workspace) {
    return (
      <div className="min-h-screen bg-ide-bg flex items-center justify-center text-slate-400 text-sm">
        Loading local sandbox...
      </div>
    );
  }

  const handleCodeChange = (content: string) => {
    if (!activeFile) return;
    const files = workspace.files.map((f) =>
      f.id === activeFile.id ? { ...f, content } : f,
    );
    updateWorkspace({ ...workspace, files });
  };

  const handleCreateFile = (path: string) => {
    const cleanPath = path.replace(/^\/+/, '');
    const name = cleanPath.split('/').pop() || cleanPath;
    const newFile: ProjectFile = {
      id: `local-${Date.now()}`,
      name,
      path: cleanPath,
      language: detectLanguage(name),
      content: '',
    };
    const next = { ...workspace, files: [...workspace.files, newFile] };
    updateWorkspace(next);
    setActiveFileId(newFile.id);
  };

  const handleRenameFile = (fileId: string, newPath: string) => {
    const cleanPath = newPath.replace(/^\/+/, '');
    const name = cleanPath.split('/').pop() || cleanPath;
    const files = workspace.files.map((f) =>
      f.id === fileId
        ? { ...f, path: cleanPath, name, language: detectLanguage(name) }
        : f,
    );
    updateWorkspace({ ...workspace, files });
  };

  const handleDeleteFile = (fileId: string) => {
    const remaining = workspace.files.filter((f) => f.id !== fileId);
    updateWorkspace({ ...workspace, files: remaining });
    if (activeFileId === fileId) {
      setActiveFileId(remaining[0]?.id ?? null);
    }
  };

  const handlePublishToLive = async () => {
    if (!user) {
      router.push('/login?redirect=/local');
      return;
    }
    setPublishing(true);
    try {
      const { data } = await api.post<{ id: string }>('/projects', {
        name: workspace.name || 'Published Local Project',
        description: 'Published from Local Coding Mode',
        template: 'web',
        files: workspace.files.map((f) => ({
          name: f.name,
          path: f.path,
          language: f.language,
          content: f.content,
        })),
      });
      router.push(`/projects/${data.id}`);
    } catch (err) {
      alert(extractErrorMessage(err, 'Failed to publish project'));
    } finally {
      setPublishing(false);
    }
  };

  const handleExportJson = () => {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${workspace.name.toLowerCase().replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="h-screen flex flex-col bg-ide-bg overflow-hidden">
      <Navbar />

      <div className="h-11 border-b border-ide-border bg-ide-panel px-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <Laptop className="w-4 h-4 text-emerald-400" />
          <input
            value={workspace.name}
            onChange={(e) => updateWorkspace({ ...workspace, name: e.target.value })}
            className="bg-transparent text-sm font-semibold text-white focus:outline-none border-b border-transparent focus:border-indigo-500"
          />
          <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            LOCAL MODE (AUTO-SAVED)
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleRunCode}
            disabled={!activeFile || isRunning}
            className="px-3 py-1 rounded text-xs font-semibold bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white flex items-center gap-1.5"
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
            className="px-2.5 py-1 rounded text-xs bg-ide-hover hover:bg-slate-700 text-slate-200 border border-ide-border flex items-center gap-1.5"
            title="Toggle Output panel"
          >
            <Terminal className="w-3.5 h-3.5" />
            Output
          </button>

          <button
            onClick={() => setShowPreview((v) => !v)}
            className="px-2.5 py-1 rounded text-xs bg-ide-hover hover:bg-slate-700 text-slate-200 border border-ide-border flex items-center gap-1.5"
          >
            {showPreview ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
            Preview
          </button>

          <button
            onClick={handleExportJson}
            className="px-2.5 py-1 rounded text-xs bg-ide-hover hover:bg-slate-700 text-slate-200 border border-ide-border flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            Export
          </button>

          <button
            disabled={publishing}
            onClick={handlePublishToLive}
            className="px-3 py-1 rounded text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1.5"
          >
            <CloudUpload className="w-3.5 h-3.5" />
            {publishing ? 'Publishing...' : 'Publish to Live'}
          </button>
        </div>
      </div>

      <div className="flex-1 flex min-h-0">
        <FileTree
          files={workspace.files}
          activeFileId={activeFile?.id ?? null}
          onSelect={(file) => setActiveFileId(file.id)}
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

          {activeFile && (
            <CodeEditor
              fileId={activeFile.id}
              language={activeFile.language}
              value={activeFile.content}
              onChange={handleCodeChange}
            />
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

        {showPreview && <LivePreview files={workspace.files} activeFile={activeFile} />}
      </div>
    </div>
  );
}
