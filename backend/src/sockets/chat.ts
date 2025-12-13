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
const roomLastActivity = new Map<string, number>(); // เก็บเวลาที่ห้องมีกิจกรรมล่าสุด (timestamp)
const roomCleanupTimers = new Map<string, NodeJS.Timeout>(); // เก็บ timer สำหรับลบแชต

const MAX_HISTORY = 200; // จำกัดจำนวนประวัติที่เก็บต่อห้อง
const CLEANUP_INTERVAL =10 * 60 * 1000; // 10 นาที (milliseconds)

// ฟังก์ชันสำหรับลบแชตทั้งหมดในห้อง
function clearRoomMessages(room: string) {
  roomMessages.set(room, []);
  // เคลียร์ timer เก่า
  const oldTimer = roomCleanupTimers.get(room);
  if (oldTimer) {
    clearTimeout(oldTimer);
    roomCleanupTimers.delete(room);
  }
}

// ฟังก์ชันสำหรับตั้ง timer ลบแชตหลังจาก 4 ชั่วโมง
function scheduleRoomCleanup(room: string) {
  // เคลียร์ timer เก่าก่อน (ถ้ามี)
  const oldTimer = roomCleanupTimers.get(room);
  if (oldTimer) {
    clearTimeout(oldTimer);
  }

  // ตั้ง timer ใหม่สำหรับลบแชตหลังจาก 4 ชั่วโมง
  const timer = setTimeout(() => {
    clearRoomMessages(room);
    roomCleanupTimers.delete(room);
    roomLastActivity.delete(room);
  }, CLEANUP_INTERVAL);

  roomCleanupTimers.set(room, timer);
  roomLastActivity.set(room, Date.now());
}

// ฟังก์ชันสำหรับลบห้องทั้งหมด (เมื่อทุกคนออก)
function deleteRoom(room: string) {
  roomUsers.delete(room);
  roomMessages.delete(room);
  roomLastActivity.delete(room);
  
  // เคลียร์ timer
  const timer = roomCleanupTimers.get(room);
  if (timer) {
    clearTimeout(timer);
    roomCleanupTimers.delete(room);
  }
}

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

  // ใช้ socket.id แทน sessionId สำหรับการติดตามผู้ใช้ในห้อง
  const isNewRoom = !roomUsers.has(room);
  if (isNewRoom) roomUsers.set(room, new Set());
  roomUsers.get(room)!.add(socket.id);

  socket.join(room);
  (socket.data as any).sessionId = sessionId;
  (socket.data as any).room = room;
  (socket.data as any).username = username;
  (socket.data as any).socketId = socket.id;

  if (!silent) {
    socket.to(room).emit("system_event", {
      type: "user_joined",
      userId: socket.id, // ใช้ socket.id แทน sessionId
      username,
      time: formatTime(),
    });
  }

  // ส่งข้อมูลห้องและประวัติให้ผู้ที่เพิ่งเข้าหรือเพิ่ง resume
  // ส่ง socket.id กลับไปให้ client ด้วย
  io.to(socket.id).emit("room_info", {
    room,
    users: Array.from(roomUsers.get(room) || []),
    socketId: socket.id, // ส่ง socket.id กลับไปให้ client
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

    // ถ้าไม่มี username ให้ใช้ socket.id ครึ่งเดียวเป็นชื่อแสดง
    const providedUsername = (payload?.username?.trim()) || "";
    const username = providedUsername || socket.id.slice(0, Math.ceil(socket.id.length / 2));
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
    const username = (socket.data as any).username || socket.id.slice(0, Math.ceil(socket.id.length / 2));
    const text = (data?.text || "").toString().slice(0, 2000).trim();
    if (!room || !text) return;

    const msg: ChatMessage = {
      room,
      userId: socket.id, // ใช้ socket.id เป็นหลัก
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

    // อัปเดตเวลากิจกรรมล่าสุดและตั้ง timer ลบแชต
    scheduleRoomCleanup(room);
  });

  // ออกจากห้องโดยตั้งใจ
  socket.on("leave_room", () => {
    const sessionId = (socket.data as any).sessionId as string | undefined;
    const room = (socket.data as any).room as string | undefined;
    const username = (socket.data as any).username as string | undefined;
    if (!sessionId || !room) return;

    // ใช้ socket.id สำหรับการลบออกจาก roomUsers
    roomUsers.get(room)?.delete(socket.id);
    
    // ถ้าทุกคนออกห้องแล้ว → ลบห้องทั้งหมด (ประวัติจะไม่มี)
    if (roomUsers.get(room)?.size === 0) {
      deleteRoom(room);
    }
    
    sessions.delete(sessionId);

    socket.leave(room);
    
    // ถ้ายังมีคนในห้องอยู่ ให้ broadcast ว่าคนนี้ออก
    if (roomUsers.has(room)) {
      socket.to(room).emit("system_event", {
        type: "user_left",
        userId: socket.id, // ใช้ socket.id แทน sessionId
        username,
        time: formatTime(),
      });
    }

    (socket.data as any).room = undefined;
    (socket.data as any).sessionId = undefined;
    (socket.data as any).socketId = undefined;
  });

  // ตัดการเชื่อมต่อ: หน่วงเวลาเผื่อเป็นการรีหน้า/เน็ตหลุด
  socket.on("disconnect", () => {
    const sessionId = (socket.data as any).sessionId as string | undefined;
    const room = (socket.data as any).room as string | undefined;
    const username = (socket.data as any).username as string | undefined;
    if (!sessionId || !room) return;

    const socketId = socket.id; // เก็บ socket.id ก่อน disconnect

    const timer = setTimeout(() => {
      // ใช้ socket.id สำหรับการลบออกจาก roomUsers
      roomUsers.get(room)?.delete(socketId);
      
      // ถ้าทุกคนออกห้องแล้ว → ลบห้องทั้งหมด (ประวัติจะไม่มี)
      if (roomUsers.get(room)?.size === 0) {
        deleteRoom(room);
      } else {
        // ถ้ายังมีคนในห้องอยู่ ให้ broadcast ว่าคนนี้ออก
        io.to(room).emit("system_event", {
          type: "user_left",
          userId: socketId,
          username,
          time: formatTime(),
        });
      }
      
      sessions.delete(sessionId);
    }, 8000); // หน่วง 8s

    const s = sessions.get(sessionId);
    sessions.set(sessionId, { room, username: username || "guest", leaveTimer: timer });
  });
}
