'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Code2, FolderKanban, Laptop, LogOut } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

export function Navbar() {
  const { user, logout } = useAuth();
  const router = useRouter();

  const handleLogout = () => {
    logout();
    router.push('/');
  };

  return (
    <header className="h-14 border-b border-ide-border bg-ide-panel px-4 flex items-center justify-between">
      <div className="flex items-center gap-6">
        <Link href="/" className="flex items-center gap-2 font-bold text-slate-100">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center">
            <Code2 className="w-5 h-5 text-white" />
          </div>
          <span>CodeSync Studio</span>
        </Link>

        <nav className="hidden sm:flex items-center gap-4 text-sm text-slate-300">
          <Link
            href="/local"
            className="flex items-center gap-1.5 hover:text-white transition-colors"
          >
            <Laptop className="w-4 h-4 text-emerald-400" />
            Local Sandbox
          </Link>
          {user && (
            <Link
              href="/dashboard"
              className="flex items-center gap-1.5 hover:text-white transition-colors"
            >
              <FolderKanban className="w-4 h-4 text-indigo-400" />
              My Projects
            </Link>
          )}
        </nav>
      </div>

      <div className="flex items-center gap-3">
        {user ? (
          <>
            <div className="flex items-center gap-2 text-sm text-slate-200">
              <span
                className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white uppercase"
                style={{ backgroundColor: user.avatarColor }}
              >
                {user.username.slice(0, 2)}
              </span>
              <span className="hidden sm:inline">{user.username}</span>
            </div>
            <button
              onClick={handleLogout}
              className="px-3 py-1.5 rounded-md text-xs font-medium bg-ide-hover hover:bg-slate-700 text-slate-200 flex items-center gap-1.5 border border-ide-border"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          </>
        ) : (
          <>
            <Link
              href="/login"
              className="px-3 py-1.5 text-sm text-slate-300 hover:text-white"
            >
              Log in
            </Link>
            <Link
              href="/register"
              className="px-3.5 py-1.5 rounded-md text-sm font-medium bg-indigo-600 hover:bg-indigo-500 text-white"
            >
              Get Started
            </Link>
          </>
        )}
      </div>
    </header>
  );
}
