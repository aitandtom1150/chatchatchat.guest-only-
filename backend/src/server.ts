import express from "express";
import http from "http";
import cors from "cors";
import { Server } from "socket.io";
import { registerChatHandlers } from "./sockets/chat";

const PORT = Number(process.env.PORT || 3001);
const FRONTEND_ORIGIN = process.env.FRONTEND_ORIGIN || "http://localhost:5173";

const app = express();
app.use(cors({ origin: FRONTEND_ORIGIN }));
app.use(express.json());

app.get("/health", (_req, res) => res.json({ ok: true, time: new Date().toISOString() }));

const server = http.createServer(app);

const io = new Server(server, {
  cors: { origin: FRONTEND_ORIGIN, methods: ["GET", "POST"] },
  // เปิด recovery: ช่วยให้ reconnect/refresh แล้วซิงก์สถานะต่อได้
  connectionStateRecovery: {
    maxDisconnectionDuration: 10_000, // 10s
    skipMiddlewares: true,
  },
});

io.on("connection", (socket) => {
  console.log("connected:", socket.id);
  registerChatHandlers(io, socket);
});

server.listen(PORT, () => {
  console.log(`SERVER RUNNING on port ${PORT}`);
  console.log(`CORS allowed origin: ${FRONTEND_ORIGIN}`);
});
