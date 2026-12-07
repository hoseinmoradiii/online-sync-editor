import { io, Socket } from 'socket.io-client';
import { TOKEN_STORAGE_KEY } from './api';

const WS_URL = process.env.NEXT_PUBLIC_WS_URL || 'http://localhost:4000';

export function createCollaborationSocket(): Socket {
  const token =
    typeof window !== 'undefined' ? localStorage.getItem(TOKEN_STORAGE_KEY) : null;

  return io(`${WS_URL}/collaboration`, {
    auth: { token },
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionAttempts: 10,
    reconnectionDelay: 1000,
  });
}
