import { io } from "socket.io-client";

export const socket = io(import.meta.env.VITE_AI_SOCKET_URL || (
  import.meta.env.DEV
    ? "http://localhost:3002"
    : "https://genai-ai.onrender.com"
), {
  withCredentials: true,
  autoConnect: false,

});

