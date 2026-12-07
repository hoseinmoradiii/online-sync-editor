"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { FolderCode, Laptop, Plus, Trash2, Users } from "lucide-react";
import { CreateProjectModal } from "@/components/CreateProjectModal";
import { Navbar } from "@/components/Navbar";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";
import { ProjectSummary } from "@/types";

export default function DashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();
  const [projects, setProjects] = useState<ProjectSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);

  const loadProjects = useCallback(async () => {
    try {
      const { data } = await api.get<ProjectSummary[]>("/projects");
      setProjects(data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && !user) {
      router.push("/login?redirect=/dashboard");
      return;
    }
    if (user) {
      loadProjects();
    }
  }, [authLoading, user, router, loadProjects]);

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.preventDefault();
    e.stopPropagation();
    if (!confirm("Delete this project permanently?")) return;
    await api.delete(`/projects/${id}`);
    setProjects((prev) => prev.filter((p) => p.id !== id));
  };

  if (authLoading || !user) {
    return (
      <div className="min-h-screen bg-ide-bg flex items-center justify-center text-slate-400 text-sm">
        Loading workspace...
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-ide-bg">
      <Navbar />

      <main className="max-w-6xl w-full mx-auto px-6 py-10 flex-1">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="text-2xl font-bold text-white">
              Your Coding Spaces
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Manage your live collaborative projects or open a local
              scratchpad.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/local"
              className="px-4 py-2 rounded-lg bg-ide-panel hover:bg-ide-hover border border-ide-border text-sm font-medium text-slate-200 flex items-center gap-2"
            >
              <Laptop className="w-4 h-4 text-emerald-400" />
              Local Mode
            </Link>
            <button
              onClick={() => setShowCreate(true)}
              className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              New Live Project
            </button>
          </div>
        </div>

        {loading ? (
          <p className="text-sm text-slate-400">Loading projects...</p>
        ) : projects.length === 0 ? (
          <div className="rounded-xl border border-dashed border-ide-border bg-ide-panel/50 p-12 text-center space-y-3">
            <FolderCode className="w-10 h-10 text-indigo-400 mx-auto" />
            <h2 className="text-lg font-semibold text-white">
              No projects yet
            </h2>
            <p className="text-sm text-slate-400 max-w-md mx-auto">
              Create your first live coding space and invite teammates with a
              shareable link.
            </p>
            <button
              onClick={() => setShowCreate(true)}
              className="mt-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold"
            >
              Create First Project
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {projects.map((p) => (
              <Link
                key={p.id}
                href={`/projects/${p.id}`}
                className="group p-5 rounded-xl bg-ide-panel border border-ide-border hover:border-indigo-500/70 transition-all flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-semibold text-white group-hover:text-indigo-300 transition-colors truncate">
                      {p.name}
                    </h3>
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-300 uppercase">
                      {p.role}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1.5 line-clamp-2">
                    {p.description || `${p.template} workspace`}
                  </p>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-400 pt-3 border-t border-ide-border">
                  <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-indigo-400" />
                      {p.collaboratorCount}
                    </span>
                    <span className="capitalize">{p.template}</span>
                  </div>

                  {p.role === "OWNER" && (
                    <button
                      onClick={(e) => handleDelete(e, p.id)}
                      title="Delete project"
                      className="p-1 rounded hover:bg-red-900/50 text-slate-500 hover:text-red-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </Link>
            ))}
          </div>
        )}
      </main>

      {showCreate && (
        <CreateProjectModal
          onClose={() => setShowCreate(false)}
          onCreated={(projectId) => {
            setShowCreate(false);
            router.push(`/projects/${projectId}`);
          }}
        />
      )}
    </div>
  );
}
