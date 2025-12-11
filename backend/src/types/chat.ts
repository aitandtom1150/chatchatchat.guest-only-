export interface ChatMessage {
  room: string;
  userId: string;      // socket.id หรือ uid จริงถ้า login
  username: string;    // guest-xxx หรือชื่อจริงถ้า login
  text: string;
  time: string;        // HH:MM
}