'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import { api, extractErrorMessage } from '@/lib/api';

interface CreateProjectModalProps {
  onClose: () => void;
  onCreated: (projectId: string) => void;
}

const TEMPLATES = [
  { id: 'web', label: 'Web App (HTML/CSS/JS)', desc: 'Instant live browser preview' },
  { id: 'typescript', label: 'TypeScript', desc: 'Typed starter project' },
  { id: 'python', label: 'Python', desc: 'Clean Python script workspace' },
  { id: 'blank', label: 'Blank JS', desc: 'Minimal single-file starter' },
];

export function CreateProjectModal({ onClose, onCreated }: CreateProjectModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [template, setTemplate] = useState('web');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const { data } = await api.post<{ id: string }>('/projects', {
        name: name.trim(),
        description: description.trim(),
        template,
      });
      onCreated(data.id);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-xl bg-ide-panel border border-ide-border shadow-2xl">
        <div className="px-5 py-4 border-b border-ide-border flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">New Live Coding Project</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-900/40 border border-red-700 text-xs text-red-200">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Project Name
            </label>
            <input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="My Collaborative App"
              className="w-full bg-ide-bg border border-ide-border rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-1">
              Description (optional)
            </label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Pair programming workspace..."
              className="w-full bg-ide-bg border border-ide-border rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300 mb-2">
              Starter Template
            </label>
            <div className="grid grid-cols-2 gap-2">
              {TEMPLATES.map((t) => (
                <button
                  type="button"
                  key={t.id}
                  onClick={() => setTemplate(t.id)}
                  className={`p-2.5 rounded-lg border text-left transition-colors ${
                    template === t.id
                      ? 'border-indigo-500 bg-indigo-600/15'
                      : 'border-ide-border bg-ide-bg hover:border-slate-600'
                  }`}
                >
                  <p className="text-xs font-semibold text-slate-100">{t.label}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">{t.desc}</p>
                </button>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-ide-hover"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white disabled:opacity-50"
            >
              {loading ? 'Creating...' : 'Create Project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
