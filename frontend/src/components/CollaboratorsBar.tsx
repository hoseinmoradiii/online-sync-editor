'use client';

import { Users } from 'lucide-react';
import { OnlineUser } from '@/types';

interface CollaboratorsBarProps {
  users: OnlineUser[];
}

export function CollaboratorsBar({ users }: CollaboratorsBarProps) {
  return (
    <div className="flex items-center gap-2">
      <div className="flex items-center -space-x-2">
        {users.slice(0, 6).map((u) => (
          <div
            key={u.socketId}
            title={`${u.username} (${u.role})`}
            className="w-7 h-7 rounded-full border-2 border-ide-panel flex items-center justify-center text-[11px] font-bold text-white uppercase shadow-sm"
            style={{ backgroundColor: u.color }}
          >
            {u.username.slice(0, 2)}
          </div>
        ))}
      </div>
      <span className="text-xs text-slate-400 flex items-center gap-1">
        <Users className="w-3.5 h-3.5 text-emerald-400" />
        {users.length} online
      </span>
    </div>
  );
}
