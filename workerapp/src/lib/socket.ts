import { io } from 'socket.io-client';
import { SOCKET_URL, socketAuth, onAuthTokenChange } from './api';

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
  auth: socketAuth,
});

// It connects at app start, before sign-in: connect again once the partner
// signs in (or out), so the server knows who is on this connection.
onAuthTokenChange(() => {
  socket.disconnect();
  socket.connect();
});
