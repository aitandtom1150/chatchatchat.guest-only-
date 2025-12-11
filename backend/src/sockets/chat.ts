import { Server, Socket } from "socket.io";
import { formatTime } from "../utils/formatTime";
import { ChatMessage } from "../types/chat";


/**
 * เก็บสถานะชั่วคราวในหน่วยความจำ (guest-mode)
 * - roomUsers: room -> set(sessionId)
 * - roomMessages: room -> ChatMessage[] (ประวัติแชตชั่วคราว)
 * - sessions: sessionId -> { room, username, leaveTimer? }
 */



type SessionData = {
  room: string;
  username: string;
  leaveTimer?: NodeJS.Timeout;
};

const roomUsers = new Map<string, Set<string>>();
const roomMessages = new Map<string, ChatMessage[]>();
const sessions = new Map<string, SessionData>();

const MAX_HISTORY = 200; // จำกัดจำนวนประวัติที่เก็บต่อห้อง

function joinRoomBySession(
  io: Server,
  socket: Socket,
  sessionId: string,
  room: string,
  username: string,
  silent = false
) {
  // เคลียร์ leaveTimer ถ้ามี (กรณี reconnect)
  const prev = sessions.get(sessionId);
  if (prev?.leaveTimer) clearTimeout(prev.leaveTimer);

  sessions.set(sessionId, { room, username });

  if (!roomUsers.has(room)) roomUsers.set(room, new Set());
  roomUsers.get(room)!.add(sessionId);

  socket.join(room);
  (socket.data as any).sessionId = sessionId;
  (socket.data as any).room = room;
  (socket.data as any).username = username;

  if (!silent) {
    socket.to(room).emit("system_event", {
      type: "user_joined",
      userId: sessionId,
      username,
      time: formatTime(),
    });
  }

  // ส่งข้อมูลห้องและประวัติให้ผู้ที่เพิ่งเข้าหรือเพิ่ง resume
  io.to(socket.id).emit("room_info", {
    room,
    users: Array.from(roomUsers.get(room) || []),
  });
  const history = roomMessages.get(room) || [];
  io.to(socket.id).emit("room_history", history);
}

export function registerChatHandlers(io: Server, socket: Socket) {
  // เข้าห้องครั้งแรก
  socket.on("join_room", (payload: { room: string; username?: string; sessionId: string }) => {
    const room = (payload?.room || "").trim();
    const sessionId = (payload?.sessionId || "").trim();
    if (!room || !sessionId) return;

    const username = (payload?.username?.trim()) || `guest-${sessionId.slice(-4)}`;
    joinRoomBySession(io, socket, sessionId, room, username, false);
  });

  // resume หลังรีเฟรช/เน็ตหลุด
  socket.on("resume_session", (payload: { sessionId: string }) => {
    const sessionId = (payload?.sessionId || "").trim();
    if (!sessionId) return;
    const data = sessions.get(sessionId);
    if (!data) return; // ไม่มี session เดิม

    // กลับเข้าห้องเดิมแบบเงียบ (ไม่ broadcast joined ซ้ำ)
    joinRoomBySession(io, socket, sessionId, data.room, data.username, true);
  });

  // ส่งข้อความ
  socket.on("send_message", (data: { room?: string; text: string }) => {
    const room = data?.room || (socket.data as any).room;
    const username = (socket.data as any).username || "guest";
    const sessionId = (socket.data as any).sessionId || socket.id;
    const text = (data?.text || "").toString().slice(0, 2000).trim();
    if (!room || !text) return;

    const msg: ChatMessage = {
      room,
      userId: sessionId,
      username,
      text,
      time: formatTime(),
    };

    // broadcast
    io.to(room).emit("receive_message", msg);

    // เก็บประวัติห้อง (ชั่วคราว)
    const arr = roomMessages.get(room) || [];
    arr.push(msg);
    if (arr.length > MAX_HISTORY) arr.shift();
    roomMessages.set(room, arr);
  });

  // ออกจากห้องโดยตั้งใจ
  socket.on("leave_room", () => {
    const sessionId = (socket.data as any).sessionId as string | undefined;
    const room = (socket.data as any).room as string | undefined;
    const username = (socket.data as any).username as string | undefined;
    if (!sessionId || !room) return;

    roomUsers.get(room)?.delete(sessionId);
    if (roomUsers.get(room)?.size === 0) {
      roomUsers.delete(room);
      roomMessages.delete(room); // ห้องว่าง → ลบประวัติ
    }
    sessions.delete(sessionId);

    socket.leave(room);
    socket.to(room).emit("system_event", {
      type: "user_left",
      userId: sessionId,
      username,
      time: formatTime(),
    });

    (socket.data as any).room = undefined;
    (socket.data as any).sessionId = undefined;
  });

  // ตัดการเชื่อมต่อ: หน่วงเวลาเผื่อเป็นการรีหน้า/เน็ตหลุด
  socket.on("disconnect", () => {
    const sessionId = (socket.data as any).sessionId as string | undefined;
    const room = (socket.data as any).room as string | undefined;
    const username = (socket.data as any).username as string | undefined;
    if (!sessionId || !room) return;

    const timer = setTimeout(() => {
      roomUsers.get(room)?.delete(sessionId);
      if (roomUsers.get(room)?.size === 0) {
        roomUsers.delete(room);
        roomMessages.delete(room); // ห้องว่าง → ลบประวัติ
      }
      sessions.delete(sessionId);

      socket.to(room).emit("system_event", {
        type: "user_left",
        userId: sessionId,
        username,
        time: formatTime(),
      });
    }, 8000); // หน่วง 8s

    const s = sessions.get(sessionId);
    sessions.set(sessionId, { room, username: username || "guest", leaveTimer: timer });
  });
}
