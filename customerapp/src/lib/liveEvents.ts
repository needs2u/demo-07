// One shared live connection to the backend for app-wide announcements (not
// per-chat or per-booking ones, which keep their own sockets). Opened while
// at least one screen listens and closed when the last one stops.
//
//   useLiveEvent('b2b_catalog_updated', reload)
//
// The backend sends 'b2b_catalog_updated' when admin changes B2B categories,
// sub-categories or their icons, so those show at once without a reload.
import { useEffect, useRef } from 'react';
import { io, Socket } from 'socket.io-client';
import { SOCKET_URL, socketAuth } from '../api/client';

let socket: Socket | null = null;
let users = 0;

const acquire = (): Socket => {
  if (!socket) socket = io(SOCKET_URL, { transports: ['polling', 'websocket'], auth: socketAuth });
  users += 1;
  return socket;
};

const release = () => {
  users = Math.max(0, users - 1);
  if (users === 0 && socket) {
    socket.disconnect();
    socket = null;
  }
};

// Calls `handler` each time `event` arrives while the screen is mounted.
// Bursts (several changes saved together) are folded into one call.
export const useLiveEvent = (event: string, handler: () => void, delayMs = 400) => {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;
  useEffect(() => {
    const s = acquire();
    let timer: ReturnType<typeof setTimeout> | null = null;
    const onEvent = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => handlerRef.current(), delayMs);
    };
    s.on(event, onEvent);
    return () => {
      if (timer) clearTimeout(timer);
      s.off(event, onEvent);
      release();
    };
  }, [event, delayMs]);
};
