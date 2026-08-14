import { io } from 'socket.io-client';
import { SOCKET_URL } from './api';

// Global socket – auto-connects on startup so the worker receives
// new_job_request events in real-time. Errors are suppressed silently
// in App.tsx (connect_error handler is a no-op) so they never spam
// the console. Reconnection is capped to avoid infinite retry loops.
export const socket = io(SOCKET_URL, {
  autoConnect: true,
  transports: ['polling', 'websocket'],
  reconnection: true,
  reconnectionAttempts: 10,
  reconnectionDelay: 4000,
  timeout: 10000,
});
