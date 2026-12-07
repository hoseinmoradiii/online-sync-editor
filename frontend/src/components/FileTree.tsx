'use client';

import React, { useState } from 'react';
import { FileCode2, FilePlus2, Pencil, Trash2, Check, X } from 'lucide-react';
import { ProjectFile } from '@/types';

interface FileTreeProps {
  files: ProjectFile[];
  activeFileId: string | null;
  readOnly?: boolean;
  onSelect: (file: ProjectFile) => void;
  onCreate: (path: string) => Promise<void> | void;
  onRename: (fileId: string, newPath: string) => Promise<void> | void;
  onDelete: (fileId: string) => Promise<void> | void;
}

export function FileTree({
  files,
  activeFileId,
  readOnly = false,
  onSelect,
  onCreate,
  onRename,
  onDelete,
}: FileTreeProps) {
  const [creating, setCreating] = useState(false);
  const [newPath, setNewPath] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editPath, setEditPath] = useState('');

  const submitCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newPath.trim();
    if (!trimmed) return;
    await onCreate(trimmed);
    setNewPath('');
    setCreating(false);
  };

  const submitRename = async (e: React.FormEvent, fileId: string) => {
    e.preventDefault();
    const trimmed = editPath.trim();
    if (!trimmed) return;
    await onRename(fileId, trimmed);
    setEditingId(null);
  };

  return (
    <aside className="w-60 shrink-0 border-r border-ide-border bg-ide-panel flex flex-col">
      <div className="px-3 py-2.5 border-b border-ide-border flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Explorer
        </span>
        {!readOnly && (
          <button
            onClick={() => setCreating((v) => !v)}
            title="New File"
            className="p-1 rounded hover:bg-ide-hover text-slate-300 hover:text-white"
          >
            <FilePlus2 className="w-4 h-4" />
          </button>
        )}
      </div>

      {creating && !readOnly && (
        <form onSubmit={submitCreate} className="p-2 border-b border-ide-border flex gap-1">
          <input
            autoFocus
            value={newPath}
            onChange={(e) => setNewPath(e.target.value)}
            placeholder="src/helper.ts"
            className="flex-1 min-w-0 bg-ide-bg border border-ide-border rounded px-2 py-1 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
          />
          <button
            type="submit"
            className="p-1 rounded bg-indigo-600 text-white hover:bg-indigo-500"
          >
            <Check className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => setCreating(false)}
            className="p-1 rounded bg-ide-hover text-slate-300"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </form>
      )}

      <div className="flex-1 overflow-y-auto py-1">
        {files.map((file) => {
          const isActive = file.id === activeFileId;
          const isEditing = editingId === file.id;

          if (isEditing) {
            return (
              <form
                key={file.id}
                onSubmit={(e) => submitRename(e, file.id)}
                className="px-2 py-1 flex items-center gap-1"
              >
                <input
                  autoFocus
                  value={editPath}
                  onChange={(e) => setEditPath(e.target.value)}
                  className="flex-1 min-w-0 bg-ide-bg border border-indigo-500 rounded px-1.5 py-0.5 text-xs text-slate-100"
                />
                <button type="submit" className="text-emerald-400 p-0.5">
                  <Check className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  className="text-slate-400 p-0.5"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </form>
            );
          }

          return (
            <div
              key={file.id}
              onClick={() => onSelect(file)}
              className={`group px-3 py-1.5 text-sm flex items-center justify-between cursor-pointer ${
                isActive
                  ? 'bg-indigo-600/20 text-indigo-300 border-l-2 border-indigo-500'
                  : 'text-slate-300 hover:bg-ide-hover'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <FileCode2 className="w-4 h-4 shrink-0 text-slate-400" />
                <span className="truncate text-xs">{file.path}</span>
              </div>

              {!readOnly && (
                <div className="hidden group-hover:flex items-center gap-1 shrink-0">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingId(file.id);
                      setEditPath(file.path);
                    }}
                    title="Rename"
                    className="p-0.5 rounded hover:bg-slate-700 text-slate-400 hover:text-white"
                  >
                    <Pencil className="w-3 h-3" />
                  </button>
                  {files.length > 1 && (
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onDelete(file.id);
                      }}
                      title="Delete"
                      className="p-0.5 rounded hover:bg-red-900/50 text-slate-400 hover:text-red-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </aside>
  );
}
