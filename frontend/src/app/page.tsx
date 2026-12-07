'use client';

import Link from 'next/link';
import { ArrowRight, Code2, Globe, Laptop, Share2, Users, Zap } from 'lucide-react';
import { Navbar } from '@/components/Navbar';
import { useAuth } from '@/context/AuthContext';

export default function HomePage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen flex flex-col bg-ide-bg">
      <Navbar />

      <main className="flex-1 flex flex-col items-center justify-center px-6 py-16">
        <div className="max-w-4xl text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs font-medium">
            <Zap className="w-3.5 h-3.5" />
            Real-Time Multi-User IDE + Offline Local Mode
          </div>

          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight text-white">
            Code Locally or{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-emerald-400">
              Collaborate Live
            </span>
          </h1>

          <p className="text-base sm:text-lg text-slate-400 max-w-2xl mx-auto">
            Create a project, share a single invite link, and write code simultaneously with
            your team. See edits, cursors, file updates, and live previews in real time.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <Link
              href={user ? '/dashboard' : '/register'}
              className="px-6 py-3 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm flex items-center gap-2 shadow-lg shadow-indigo-600/20"
            >
              {user ? 'Open Dashboard' : 'Start Live Project'}
              <ArrowRight className="w-4 h-4" />
            </Link>

            <Link
              href="/local"
              className="px-6 py-3 rounded-lg bg-ide-panel hover:bg-ide-hover text-slate-100 font-semibold text-sm border border-ide-border flex items-center gap-2"
            >
              <Laptop className="w-4 h-4 text-emerald-400" />
              Open Local Sandbox
            </Link>
          </div>
        </div>

        <div className="max-w-5xl w-full grid grid-cols-1 md:grid-cols-3 gap-5 mt-16">
          <div className="p-6 rounded-xl bg-ide-panel border border-ide-border space-y-2">
            <Users className="w-6 h-6 text-indigo-400" />
            <h3 className="font-semibold text-white">Simultaneous Editing</h3>
            <p className="text-sm text-slate-400">
              Multiple developers edit the same files over Socket.IO with live remote cursors
              and automatic PostgreSQL persistence.
            </p>
          </div>

          <div className="p-6 rounded-xl bg-ide-panel border border-ide-border space-y-2">
            <Share2 className="w-6 h-6 text-emerald-400" />
            <h3 className="font-semibold text-white">One-Click Invite Links</h3>
            <p className="text-sm text-slate-400">
              Share your workspace URL with anyone who has an account. Manage Editor and
              Viewer roles or rotate invite tokens anytime.
            </p>
          </div>

          <div className="p-6 rounded-xl bg-ide-panel border border-ide-border space-y-2">
            <Globe className="w-6 h-6 text-amber-400" />
            <h3 className="font-semibold text-white">Local + Cloud Seamless</h3>
            <p className="text-sm text-slate-400">
              Prototype offline in Local Mode with live HTML/CSS/JS preview, then publish
              your workspace to a live collaborative room in one click.
            </p>
          </div>
        </div>
      </main>

      <footer className="py-5 border-t border-ide-border text-center text-xs text-slate-500 flex items-center justify-center gap-2">
        <Code2 className="w-4 h-4" />
        CodeSync Studio — Next.js + NestJS + Socket.IO + PostgreSQL
      </footer>
    </div>
  );
}
