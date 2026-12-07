'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Play, Terminal, Trash2 } from 'lucide-react';
import { ProjectFile } from '@/types';

interface LivePreviewProps {
  files: ProjectFile[];
  activeFile: ProjectFile | null;
}

export function LivePreview({ files, activeFile }: LivePreviewProps) {
  const [logs, setLogs] = useState<{ type: string; text: string }[]>([]);
  const [runKey, setRunKey] = useState(0);

  useEffect(() => {
    const handler = (event: MessageEvent) => {
      if (event.data?.source === 'codesync-preview') {
        setLogs((prev) => [
          ...prev.slice(-99),
          { type: event.data.level, text: event.data.message },
        ]);
      }
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, []);

  const srcDoc = useMemo(() => {
    const htmlFile = files.find((f) => f.name.endsWith('.html'));
    const cssFiles = files.filter((f) => f.name.endsWith('.css'));
    const jsFiles = files.filter(
      (f) => f.name.endsWith('.js') || (activeFile?.id === f.id && f.language === 'javascript'),
    );

    const consoleBridge = `
      <script>
        (function() {
          const send = (level, args) => {
            window.parent.postMessage({
              source: 'codesync-preview',
              level,
              message: args.map(a => typeof a === 'object' ? JSON.stringify(a) : String(a)).join(' ')
            }, '*');
          };
          ['log', 'warn', 'error'].forEach((lvl) => {
            const orig = console[lvl];
            console[lvl] = function(...args) {
              send(lvl, args);
              orig.apply(console, args);
            };
          });
          window.addEventListener('error', (e) => send('error', [e.message]));
        })();
      </script>
    `;

    const combinedCss = cssFiles.map((f) => f.content).join('\n');
    const combinedJs = jsFiles.map((f) => f.content).join('\n');

    if (htmlFile) {
      let doc = htmlFile.content;
      doc = doc.replace(/<link[^>]*href=["'][^"']*\.css["'][^>]*>/gi, '');
      doc = doc.replace(/<script[^>]*src=["'][^"']*\.js["'][^>]*><\/script>/gi, '');
      if (doc.includes('</head>')) {
        doc = doc.replace('</head>', `<style>${combinedCss}</style>${consoleBridge}</head>`);
      } else {
        doc = `<style>${combinedCss}</style>${consoleBridge}${doc}`;
      }
      if (doc.includes('</body>')) {
        doc = doc.replace('</body>', `<script>${combinedJs}</script></body>`);
      } else {
        doc = `${doc}<script>${combinedJs}</script>`;
      }
      return doc;
    }

    return `<!DOCTYPE html>
      <html>
        <head>
          <style>body{background:#0d1117;color:#cbd5e1;font-family:monospace;padding:16px;font-size:13px;}</style>
          ${consoleBridge}
        </head>
        <body>
          <div>JavaScript sandbox ready. Check console output below.</div>
          <script>${combinedJs}</script>
        </body>
      </html>`;
  }, [files, activeFile, runKey]);

  return (
    <div className="w-96 shrink-0 border-l border-ide-border bg-ide-panel flex flex-col">
      <div className="px-3 py-2 border-b border-ide-border flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Live Preview
        </span>
        <button
          onClick={() => {
            setLogs([]);
            setRunKey((k) => k + 1);
          }}
          className="px-2.5 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium flex items-center gap-1"
        >
          <Play className="w-3 h-3" />
          Run
        </button>
      </div>

      <iframe
        key={runKey}
        title="Live Preview"
        sandbox="allow-scripts"
        srcDoc={srcDoc}
        className="flex-1 w-full bg-white"
      />

      <div className="h-40 border-t border-ide-border bg-ide-bg flex flex-col">
        <div className="px-3 py-1.5 border-b border-ide-border flex items-center justify-between">
          <span className="text-[11px] font-semibold uppercase text-slate-400 flex items-center gap-1.5">
            <Terminal className="w-3.5 h-3.5" />
            Console
          </span>
          <button
            onClick={() => setLogs([])}
            className="text-slate-400 hover:text-white"
            title="Clear console"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-2 font-mono text-xs space-y-1">
          {logs.length === 0 ? (
            <p className="text-slate-500">No console output yet.</p>
          ) : (
            logs.map((entry, idx) => (
              <div
                key={idx}
                className={
                  entry.type === 'error'
                    ? 'text-red-400'
                    : entry.type === 'warn'
                    ? 'text-amber-300'
                    : 'text-emerald-300'
                }
              >
                &gt; {entry.text}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
