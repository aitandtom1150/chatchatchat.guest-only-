export interface ChatMessage {
  room: string;
  userId: string;
  username: string;
  text: string;
  time: string; // HH:MM
}

export type SystemEvent =
  | { type: "user_joined"; userId: string; username: string; time: string }
  | { type: "user_left"; userId: string; username: string; time: string };

export interface RoomInfo {
  room: string;
  users: string[];
  socketId?: string; // socket.id ที่ server ส่งกลับมา
}
