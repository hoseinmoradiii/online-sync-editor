'use client';

import React, { useEffect, useRef } from 'react';
import Editor, { OnMount } from '@monaco-editor/react';
import type * as Monaco from 'monaco-editor';
import { RemoteCursor } from '@/types';

interface CodeEditorProps {
  fileId: string;
  language: string;
  value: string;
  readOnly?: boolean;
  remoteCursors?: RemoteCursor[];
  onChange: (value: string) => void;
  onCursorMove?: (
    position: { lineNumber: number; column: number },
    selection?: {
      startLineNumber: number;
      startColumn: number;
      endLineNumber: number;
      endColumn: number;
    },
  ) => void;
}

export function CodeEditor({
  fileId,
  language,
  value,
  readOnly = false,
  remoteCursors = [],
  onChange,
  onCursorMove,
}: CodeEditorProps) {
  const editorRef = useRef<Monaco.editor.IStandaloneCodeEditor | null>(null);
  const monacoRef = useRef<typeof Monaco | null>(null);
  const decorationsRef = useRef<string[]>([]);
  const suppressChangeRef = useRef(false);

  const handleMount: OnMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    editor.onDidChangeCursorPosition((e) => {
      if (!onCursorMove) return;
      const sel = editor.getSelection();
      onCursorMove(
        { lineNumber: e.position.lineNumber, column: e.position.column },
        sel
          ? {
              startLineNumber: sel.startLineNumber,
              startColumn: sel.startColumn,
              endLineNumber: sel.endLineNumber,
              endColumn: sel.endColumn,
            }
          : undefined,
      );
    });
  };

  // Sync external updates into Monaco without resetting local cursor unnecessarily
  useEffect(() => {
    const editor = editorRef.current;
    if (!editor) return;
    const current = editor.getValue();
    if (current !== value) {
      const pos = editor.getPosition();
      suppressChangeRef.current = true;
      editor.setValue(value);
      if (pos) {
        editor.setPosition(pos);
      }
      suppressChangeRef.current = false;
    }
  }, [value, fileId]);

  // Render remote collaborator cursors as Monaco decorations
  useEffect(() => {
    const editor = editorRef.current;
    const monaco = monacoRef.current;
    if (!editor || !monaco) return;

    const activeCursors = remoteCursors.filter((c) => c.fileId === fileId);
    const newDecorations: Monaco.editor.IModelDeltaDecoration[] = [];

    for (const cursor of activeCursors) {
      const { lineNumber, column } = cursor.position;
      newDecorations.push({
        range: new monaco.Range(lineNumber, column, lineNumber, column + 1),
        options: {
          className: 'remote-cursor-caret',
          hoverMessage: { value: `**${cursor.username}**` },
          beforeContentClassName: 'remote-cursor-line',
        },
      });

      if (
        cursor.selection &&
        (cursor.selection.startLineNumber !== cursor.selection.endLineNumber ||
          cursor.selection.startColumn !== cursor.selection.endColumn)
      ) {
        newDecorations.push({
          range: new monaco.Range(
            cursor.selection.startLineNumber,
            cursor.selection.startColumn,
            cursor.selection.endLineNumber,
            cursor.selection.endColumn,
          ),
          options: {
            className: 'remote-selection-highlight',
            hoverMessage: { value: `Selected by **${cursor.username}**` },
          },
        });
      }
    }

    decorationsRef.current = editor.deltaDecorations(
      decorationsRef.current,
      newDecorations,
    );
  }, [remoteCursors, fileId]);

  return (
    <div className="flex-1 h-full min-h-0 relative">
      <Editor
        height="100%"
        theme="vs-dark"
        path={fileId}
        language={language}
        defaultValue={value}
        onMount={handleMount}
        onChange={(val) => {
          if (suppressChangeRef.current) return;
          onChange(val ?? '');
        }}
        options={{
          readOnly,
          fontSize: 14,
          minimap: { enabled: true },
          automaticLayout: true,
          tabSize: 2,
          wordWrap: 'on',
          scrollBeyondLastLine: false,
          smoothScrolling: true,
          cursorBlinking: 'smooth',
          padding: { top: 12 },
        }}
      />
    </div>
  );
}
