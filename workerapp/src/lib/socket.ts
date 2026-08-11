import { io } from 'socket.io-client';
import { api } from './api';

const SOCKET_URL = api.defaults.baseURL || 'http://localhost:5000';

export const socket = io(SOCKET_URL, {
  autoConnect: true,
});
