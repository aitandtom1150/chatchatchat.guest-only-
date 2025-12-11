import { io, Socket } from "socket.io-client";
const URL = import.meta.env.VITE_SOCKET_URL as string;

let socket: Socket | null = null;

export function getSocket(): Socket {
  if (!socket) {
    socket = io(URL, {
      transports: ["websocket"],
      autoConnect: true,
      ackTimeout: 5000,
      // ใช้ร่วมกับ server.connectionStateRecovery
      // (client ไม่มี flag ตรง ๆ แต่การ reconnect จะพยายาม recover ให้)
    });
  }
  return socket;
}
