import { useCallback, useEffect, useRef, useState } from "react";
import { getSocket } from "../services/socket";
import type { ChatMessage, RoomInfo, SystemEvent } from "../types/chat";

function getOrCreateSessionId(): string {
  const key = "chatchatchat.sessionId";

  // กันไม่ให้ error ถ้า localStorage ยังใช้ไม่ได้
  if (typeof window === "undefined" || !window.localStorage) {
    return Math.random().toString(36).slice(2);
  }

  let id = localStorage.getItem(key);
  if (!id) {
    // ใช้ crypto.randomUUID ถ้ามี
    if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
      id = (crypto as any).randomUUID();
    } else {
      id = Math.random().toString(36).slice(2);
    }
    localStorage.setItem(key, id ?? "");
  }
  return id!;
}

export function useSocket() {
  const socket = useRef(getSocket());
  const sessionId = useRef(getOrCreateSessionId()); // ถาวรระหว่างเปิดบราวเซอร์

  const [connected, setConnected] = useState(socket.current.connected);
  const [room, setRoom] = useState<string>("");
  const [username, setUsername] = useState<string>("");
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [systemLogs, setSystemLogs] = useState<SystemEvent[]>([]);
  const [roomInfo, setRoomInfo] = useState<RoomInfo | null>(null);
  const [mySocketId, setMySocketId] = useState<string>(""); // เก็บ socket.id ของตัวเอง

  useEffect(() => {
    const s = socket.current;

    const onDisconnect = () => setConnected(false);

    const onReceiveMessage = (msg: ChatMessage) => {
      setMessages((prev) => [...prev, msg]);
    };

    const onSystemEvent = (evt: SystemEvent) => {
      setSystemLogs((prev) => [...prev, evt]);
    };

    const onRoomInfo = (info: RoomInfo) => {
      setRoomInfo(info);
      setRoom(info.room);
      // เก็บ socket.id ที่ server ส่งกลับมา
      if (info.socketId) {
        setMySocketId(info.socketId);
      }
    };

    // เก็บ socket.id เมื่อเชื่อมต่อ (fallback ถ้า room_info ไม่ส่งมา)
    const onConnect = () => {
      setConnected(true);
      // เก็บ socket.id ทันทีเมื่อเชื่อมต่อ
      if (s.id) {
        setMySocketId(s.id);
      }
    };

    // ตั้งค่า socket.id ถ้าเชื่อมต่ออยู่แล้ว
    if (s.connected && s.id) {
      setMySocketId(s.id);
    }

    const onRoomHistory = (list: ChatMessage[]) => {
      // แทนค่า history ทั้งชุดที่มาจาก server
      setMessages(list);
    };

    s.on("connect", onConnect);
    s.on("disconnect", onDisconnect);
    s.on("receive_message", onReceiveMessage);
    s.on("system_event", onSystemEvent);
    s.on("room_info", onRoomInfo);
    s.on("room_history", onRoomHistory);

    return () => {
      s.off("connect", onConnect);
      s.off("disconnect", onDisconnect);
      s.off("receive_message", onReceiveMessage);
      s.off("system_event", onSystemEvent);
      s.off("room_info", onRoomInfo);
      s.off("room_history", onRoomHistory);
    };
  }, []);

  const joinRoom = useCallback((roomName: string, uname?: string) => {
    const trimmed = roomName.trim();
    if (!trimmed) return;
    setRoom(trimmed);
    const name = (uname || "").trim();
    if (name) setUsername(name);

    // เก็บไว้เพื่อ resume ตอนรีหน้า (แยกต่อแท็บ)
    sessionStorage.setItem("chatchatchat.lastRoom", trimmed);
    sessionStorage.setItem("chatchatchat.lastName", name || "");

    socket.current.emit("join_room", {
      room: trimmed,
      username: name || undefined,
      sessionId: sessionId.current,
    });

    // เคลียร์ state ขณะย้ายห้อง
    setMessages([]);
    setSystemLogs([]);
  }, []);

  const leaveRoom = useCallback(() => {
    socket.current.emit("leave_room");
    setRoom("");
    setRoomInfo(null);
    setMessages([]);
    setSystemLogs([]);
    sessionStorage.removeItem("chatchatchat.lastRoom");
    sessionStorage.removeItem("chatchatchat.lastName");
  }, []);
  const resume = useCallback(() => {
    // แค่ขอให้ server ใส่เรากลับเข้าห้องเดิม + ส่ง history
    socket.current.emit("resume_session", { sessionId: sessionId.current });
  }, []);

  const sendMessage = useCallback(
    (text: string) => {
      if (!room) return;
      socket.current.emit("send_message", { room, text });
    },
    [room]
  );

  return {
    connected,
    room,
    username,
    messages,
    systemLogs,
    roomInfo,
    mySocketId, // ส่ง socket.id ออกไปให้ใช้เปรียบเทียบ
    joinRoom,
    leaveRoom,
    sendMessage,
    resume, // 👈 เพิ่มตัวนี้ออกไปให้หน้า ChatRoom ใช้
  };
}
