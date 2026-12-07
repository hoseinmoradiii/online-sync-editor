'use client';

import React, { useState } from 'react';
import { MessageSquare, Send } from 'lucide-react';
import { ChatMessage } from '@/types';

interface ChatPanelProps {
  messages: ChatMessage[];
  onSend: (text: string) => void;
}

export function ChatPanel({ messages, onSend }: ChatPanelProps) {
  const [input, setInput] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim()) return;
    onSend(input.trim());
    setInput('');
  };

  return (
    <div className="w-72 shrink-0 border-l border-ide-border bg-ide-panel flex flex-col">
      <div className="px-3 py-2.5 border-b border-ide-border flex items-center gap-2">
        <MessageSquare className="w-4 h-4 text-indigo-400" />
        <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
          Room Chat
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {messages.length === 0 ? (
          <p className="text-xs text-slate-500 text-center mt-6">
            Send a message to collaborators in this workspace.
          </p>
        ) : (
          messages.map((m) => (
            <div key={m.id} className="space-y-0.5">
              <div className="flex items-center gap-1.5">
                <span
                  className="w-2 h-2 rounded-full"
                  style={{ backgroundColor: m.color }}
                />
                <span className="text-xs font-semibold text-slate-200">
                  {m.username}
                </span>
                <span className="text-[10px] text-slate-500">
                  {new Date(m.sentAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
              <p className="text-xs text-slate-300 pl-3.5 break-words">{m.message}</p>
            </div>
          ))
        )}
      </div>

      <form onSubmit={handleSubmit} className="p-2 border-t border-ide-border flex gap-1.5">
        <input
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Message team..."
          className="flex-1 bg-ide-bg border border-ide-border rounded-md px-2.5 py-1.5 text-xs text-slate-100 focus:outline-none focus:border-indigo-500"
        />
        <button
          type="submit"
          className="p-1.5 rounded-md bg-indigo-600 hover:bg-indigo-500 text-white"
        >
          <Send className="w-3.5 h-3.5" />
        </button>
      </form>
    </div>
  );
}
