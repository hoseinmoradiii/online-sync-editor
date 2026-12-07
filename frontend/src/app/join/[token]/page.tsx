'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { useAuth } from '@/context/AuthContext';
import { api, extractErrorMessage } from '@/lib/api';

export default function JoinProjectPage() {
  const { token } = useParams<{ token: string }>();
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      router.replace(`/login?redirect=${encodeURIComponent(`/join/${token}`)}`);
      return;
    }

    const join = async () => {
      try {
        const { data } = await api.post<{ projectId: string }>(`/projects/join/${token}`);
        router.replace(`/projects/${data.projectId}`);
      } catch (err) {
        setError(extractErrorMessage(err, 'Could not join this coding space'));
      }
    };

    join();
  }, [authLoading, user, token, router]);

  return (
    <div className="min-h-screen flex flex-col bg-ide-bg">
      <Navbar />
      <main className="flex-1 flex items-center justify-center p-6">
        {error ? (
          <div className="max-w-md w-full p-6 rounded-xl bg-ide-panel border border-ide-border text-center space-y-4">
            <h1 className="text-lg font-semibold text-white">Unable to Join Space</h1>
            <p className="text-sm text-red-400">{error}</p>
            <Link
              href="/dashboard"
              className="inline-block px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold"
            >
              Go to Dashboard
            </Link>
          </div>
        ) : (
          <p className="text-sm text-slate-300">Joining live coding space...</p>
        )}
      </main>
    </div>
  );
}
