'use client';

import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Loader2,
  Play,
  Terminal,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import { ExecutionResult } from '@/types';

interface RunOutputPanelProps {
  activeFileName: string | null;
  activeLanguage: string | null;
  isRunning: boolean;
  result: ExecutionResult | null;
  error: string | null;
  stdin: string;
  onStdinChange: (value: string) => void;
  onRun: () => void;
  onClear: () => void;
  onClose: () => void;
}

export function RunOutputPanel({
  activeFileName,
  activeLanguage,
  isRunning,
  result,
  error,
  stdin,
  onStdinChange,
  onRun,
  onClear,
  onClose,
}: RunOutputPanelProps) {
  const [activeTab, setActiveTab] = useState<'output' | 'stdin'>('output');

  const isSuccess = result && !result.timedOut && result.exitCode === 0;
  const isFailure = result && (result.timedOut || (result.exitCode !== null && result.exitCode !== 0));

  return (
    <div className="h-64 shrink-0 border-t border-ide-border bg-ide-bg flex flex-col">
      {/* Header Bar */}
      <div className="h-9 px-3 border-b border-ide-border bg-ide-panel flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={() => setActiveTab('output')}
            className={`px-2.5 py-1 rounded text-[11px] font-semibold flex items-center gap-1.5 transition-colors ${
              activeTab === 'output'
                ? 'bg-ide-bg text-white border border-ide-border'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" />
            Output
          </button>
          <button
            onClick={() => setActiveTab('stdin')}
            className={`px-2.5 py-1 rounded text-[11px] font-semibold flex items-center gap-1.5 transition-colors ${
              activeTab === 'stdin'
                ? 'bg-ide-bg text-white border border-ide-border'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Input (stdin)
            {stdin.length > 0 && (
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400" />
            )}
          </button>

          {isRunning && (
            <span className="ml-2 flex items-center gap-1.5 text-[11px] text-indigo-300">
              <Loader2 className="w-3 h-3 animate-spin" />
              Running{activeFileName ? ` ${activeFileName}` : ''}...
            </span>
          )}

          {!isRunning && result && (
            <div className="ml-2 flex items-center gap-2 text-[11px] min-w-0">
              {result.timedOut ? (
                <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3" />
                  Timed out
                </span>
              ) : isSuccess ? (
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3" />
                  Exit 0
                </span>
              ) : isFailure ? (
                <span className="px-1.5 py-0.5 rounded bg-red-500/15 text-red-300 border border-red-500/30 flex items-center gap-1">
                  <XCircle className="w-3 h-3" />
                  Exit {result.exitCode ?? '?'}
                </span>
              ) : null}

              <span className="flex items-center gap-1 text-slate-400 font-mono">
                <Clock className="w-3 h-3" />
                {result.executionTimeMs} ms
              </span>

              {result.ranBy && (
                <span className="hidden sm:inline-flex items-center gap-1.5 text-slate-400 truncate">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: result.ranByColor || '#6366f1' }}
                  />
                  Ran by {result.ranBy}
                  {result.fileName ? ` · ${result.fileName}` : ''}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {activeLanguage && (
            <span className="hidden md:inline text-[10px] uppercase text-slate-500 px-1.5">
              {activeLanguage}
            </span>
          )}
          <button
            onClick={onRun}
            disabled={isRunning}
            className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-[11px] font-semibold flex items-center gap-1"
            title="Run active file (Ctrl/Cmd + Enter)"
          >
            {isRunning ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <Play className="w-3 h-3 fill-current" />
            )}
            Run
          </button>
          <button
            onClick={onClear}
            className="p-1 rounded hover:bg-ide-hover text-slate-400 hover:text-white"
            title="Clear output"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-ide-hover text-slate-400 hover:text-white"
            title="Close output panel"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Body */}
      {activeTab === 'stdin' ? (
        <div className="flex-1 flex flex-col p-3 gap-1.5 min-h-0">
          <label className="text-[11px] text-slate-400">
            Standard input passed to your program when you click Run:
          </label>
          <textarea
            value={stdin}
            onChange={(e) => onStdinChange(e.target.value)}
            placeholder="Enter program input here (each line is sent to stdin)..."
            className="flex-1 w-full bg-ide-panel border border-ide-border rounded-md p-2.5 font-mono text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-indigo-500 resize-none"
          />
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-3 font-mono text-xs space-y-2 min-h-0">
          {error && (
            <div className="p-2.5 rounded-md bg-red-500/10 border border-red-500/30 text-red-300 whitespace-pre-wrap">
              {error}
            </div>
          )}

          {!isRunning && !result && !error && (
            <p className="text-slate-500">
              Click <span className="text-emerald-400 font-semibold">Run</span> (or press{' '}
              <kbd className="px-1.5 py-0.5 rounded bg-ide-panel border border-ide-border text-[10px] text-slate-300">
                Ctrl+Enter
              </kbd>
              ) to execute JavaScript, TypeScript, Python, C, C++, or Shell files.
            </p>
          )}

          {result && (
            <>
              {result.stdout && (
                <pre className="text-emerald-200 whitespace-pre-wrap break-words leading-relaxed">
                  {result.stdout}
                </pre>
              )}
              {result.stderr && (
                <pre className="text-red-300 whitespace-pre-wrap break-words leading-relaxed">
                  {result.stderr}
                </pre>
              )}
              {!result.stdout && !result.stderr && !result.timedOut && (
                <p className="text-slate-500 italic">
                  Program finished with no output (exit code {result.exitCode ?? 0}).
                </p>
              )}
              {result.truncated && (
                <p className="text-amber-300 text-[11px]">
                  Note: Output was truncated because it exceeded the maximum size limit.
                </p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
