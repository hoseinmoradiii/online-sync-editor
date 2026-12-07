'use client';

import React, { useState } from 'react';
import { Check, Copy, RefreshCw, Shield, Trash2, X } from 'lucide-react';
import { api, extractErrorMessage } from '@/lib/api';
import { CollaboratorRole, ProjectDetail } from '@/types';

interface ShareModalProps {
  project: ProjectDetail;
  isOwner: boolean;
  onClose: () => void;
  onUpdated: (updated: ProjectDetail) => void;
}

export function ShareModal({ project, isOwner, onClose, onUpdated }: ShareModalProps) {
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/join/${project.shareToken}`
      : `/join/${project.shareToken}`;

  const copyLink = async () => {
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const toggleLiveShare = async () => {
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.patch<ProjectDetail>(`/projects/${project.id}`, {
        isLiveShared: !project.isLiveShared,
      });
      onUpdated(data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const regenerateToken = async () => {
    setBusy(true);
    setError(null);
    try {
      const { data } = await api.post<{ shareToken: string }>(
        `/projects/${project.id}/share/regenerate`,
      );
      onUpdated({ ...project, shareToken: data.shareToken });
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const updateRole = async (userId: string, role: CollaboratorRole) => {
    setBusy(true);
    setError(null);
    try {
      await api.patch(`/projects/${project.id}/collaborators/${userId}`, { role });
      const { data } = await api.get<ProjectDetail>(`/projects/${project.id}`);
      onUpdated(data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const removeCollaborator = async (userId: string) => {
    setBusy(true);
    setError(null);
    try {
      await api.delete(`/projects/${project.id}/collaborators/${userId}`);
      const { data } = await api.get<ProjectDetail>(`/projects/${project.id}`);
      onUpdated(data);
    } catch (err) {
      setError(extractErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-xl bg-ide-panel border border-ide-border shadow-2xl overflow-hidden">
        <div className="px-5 py-4 border-b border-ide-border flex items-center justify-between">
          <h2 className="text-base font-semibold text-white">Share Coding Space</h2>
          <button onClick={onClose} className="text-slate-400 hover:text-white">
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5">
          {error && (
            <div className="p-3 rounded-lg bg-red-900/40 border border-red-700 text-xs text-red-200">
              {error}
            </div>
          )}

          <div className="flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-200">Live Link Collaboration</p>
              <p className="text-xs text-slate-400">
                Any signed-in user with this link can join and code in real time.
              </p>
            </div>
            {isOwner && (
              <button
                disabled={busy}
                onClick={toggleLiveShare}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  project.isLiveShared
                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                    : 'bg-slate-800 text-slate-400 border border-ide-border'
                }`}
              >
                {project.isLiveShared ? 'Enabled' : 'Disabled'}
              </button>
            )}
          </div>

          <div className="flex gap-2">
            <input
              readOnly
              value={shareUrl}
              className="flex-1 bg-ide-bg border border-ide-border rounded-lg px-3 py-2 text-xs text-slate-200 font-mono"
            />
            <button
              onClick={copyLink}
              className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-medium flex items-center gap-1.5"
            >
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? 'Copied' : 'Copy'}
            </button>
            {isOwner && (
              <button
                disabled={busy}
                onClick={regenerateToken}
                title="Regenerate invite link"
                className="p-2 rounded-lg bg-ide-hover hover:bg-slate-700 text-slate-300 border border-ide-border"
              >
                <RefreshCw className="w-4 h-4" />
              </button>
            )}
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2.5 flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5" />
              Collaborators ({project.collaborators.length})
            </h3>

            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {project.collaborators.map((c) => (
                <div
                  key={c.id}
                  className="flex items-center justify-between p-2.5 rounded-lg bg-ide-bg border border-ide-border"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white uppercase"
                      style={{ backgroundColor: c.user.avatarColor }}
                    >
                      {c.user.username.slice(0, 2)}
                    </span>
                    <div>
                      <p className="text-xs font-medium text-slate-100">
                        {c.user.username}
                      </p>
                      <p className="text-[11px] text-slate-400">{c.user.email}</p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {c.role === 'OWNER' || !isOwner ? (
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-[11px] text-slate-300 font-medium">
                        {c.role}
                      </span>
                    ) : (
                      <>
                        <select
                          disabled={busy}
                          value={c.role}
                          onChange={(e) =>
                            updateRole(c.userId, e.target.value as CollaboratorRole)
                          }
                          className="bg-ide-panel border border-ide-border rounded px-2 py-1 text-xs text-slate-200"
                        >
                          <option value="EDITOR">EDITOR</option>
                          <option value="VIEWER">VIEWER</option>
                        </select>
                        <button
                          disabled={busy}
                          onClick={() => removeCollaborator(c.userId)}
                          className="p-1 text-slate-400 hover:text-red-400"
                          title="Remove collaborator"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
