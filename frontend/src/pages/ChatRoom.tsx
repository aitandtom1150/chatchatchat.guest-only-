import { useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate, useParams } from "react-router-dom";
import { useSocket } from "../hooks/useSocket";
import type { ChatMessage, SystemEvent } from "../types/chat";

function SystemLine({ evt }: { evt: SystemEvent }) {
  const text =
    evt.type === "user_joined"
      ? `${evt.username} joined`
      : `${evt.username} left`;
  return (
    <div
      style={{
        textAlign: "center",
        fontSize: 12,
        opacity: 0.7,
        margin: "6px 0",
      }}
    >
      — {text} • {evt.time} —
    </div>
  );
}

function MessageBubble({ me, msg }: { me: boolean; msg: ChatMessage }) {
  return (
    <div
      style={{
        display: "flex",
        justifyContent: me ? "flex-end" : "flex-start",
      }}
    >
      <div
        style={{
          maxWidth: 520,
          padding: "8px 12px",
          borderRadius: 12,
          background: me ? "#353535" : "#5d5d5d",
          margin: "4px 0",
          overflowWrap: "break-word",
          color: "white",
        }}
      >
        <div style={{ fontSize: 10, opacity: 0.8 }}>
          {msg.username} • {msg.time}
        </div>
        {/* แสดงข้อความด้วย <pre> เพื่อรักษา format (indent, newline) */}
        <pre
          style={{
            whiteSpace: "pre-wrap",
            margin: 0,
            fontFamily:
              "ui-monospace, SFMono-Regular, Menlo, Monaco, 'Courier New', monospace",
            fontSize: 13,
            textAlign: me ? "right" : "left",
          }}
        >
          {msg.text}
        </pre>
      </div>
    </div>
  );
}

export default function ChatRoom() {
  const { roomName } = useParams();
  const nav = useNavigate();
  const { search } = useLocation();
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const presetName = params.get("name") || "";

  const {
    connected,
    room,
    joinRoom,
    resume,
    leaveRoom,
    sendMessage,
    messages,
    systemLogs,
  } = useSocket();

  const [hover, setHover] = useState(false);

  <button
    onMouseEnter={() => setHover(true)}
    onMouseLeave={() => setHover(false)}
    style={{
      padding: "8px 15px",
      borderRadius: 8,
      background: hover ? "#eee" : "white",
      transition: "0.2s",
    }}
  >
    ← Rooms
  </button>;

  const [text, setText] = useState("");
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const messagesRef = useRef<HTMLDivElement | null>(null);

  // current username heuristic:
  const currentUsername = useMemo(() => {
    return sessionStorage.getItem("chatchatchat.username") || presetName || "";
  }, [presetName]);

  // join / resume logic
  useEffect(() => {
    if (!roomName) return;
    const lastRoom = sessionStorage.getItem("chatchatchat.lastRoom");
    if (lastRoom && lastRoom === roomName) {
      resume();
    } else {
      joinRoom(roomName, presetName);
    }
    // don't leave on cleanup (so resume works)
  }, [roomName, presetName, joinRoom, resume]);

  // auto scroll เมื่อ messages / systemLogs เปลี่ยน
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, systemLogs]);

  const onSend = (value?: string) => {
    const toSend = value !== undefined ? value : text;
    // ถ้าต้องการ allow leading/trailing spaces ให้ไม่ trim — แต่จะเช็คความยาวจริง
    if (!toSend || !connected) return;
    sendMessage(toSend);
    setText("");
  };

  const onLeave = () => {
    leaveRoom();
    nav("/");
  };

  const sendingDisabled = !connected || text.length === 0;

  // Prevent the overall page from scrolling: we make the component full viewport and hide overflow.
  // The only scrollable area will be the messages box (overflowY: auto).
  return (
    <div
      style={{
        height: "98vh",
        overflow: "hidden", // ห้ามเลื่อนทั้งหน้า
        display: "grid",
        gridTemplateRows: "auto 1fr auto",
        background: "#211313",
        borderRadius: 16,
      }}
    >
      {/* header */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 12,
          padding: "10px 12px",
          borderBottom: "1px solid #000000",
          background: "#161616",
          zIndex: 2,
        }}
      >
        <button
          onClick={onLeave}
          onMouseEnter={() => setHover(true)}
          onMouseLeave={() => setHover(false)}
          style={{
            padding: "8px 15px",
            borderRadius: 8,
            fontWeight: 600,
            border: "none",
            cursor: "pointer",
            background: hover ? "#ff0000" : "#a70000",
            color: "white"
          }}
        >
          DISCONNECT
        </button>
        <div style={{ fontWeight: 700, color: "white", }}>room : {room || roomName}</div>
        <div style={{ marginLeft: "auto", fontSize: 12, opacity: 0.8 , color: "white",}}>
          {connected ? "● online" : "… reconnecting"}
        </div>
      </div>

      {/* messages (scrollable only this box) */}
      <div
        ref={messagesRef}
        style={{
          padding: 12,
          overflowY: "auto",
          overflowX: "hidden",
          background: "#2c2c2c",
          display: "flex",
          flexDirection: "column",
          gap: 1,
        }}
      >
        {systemLogs.map((e, i) => (
          <SystemLine key={`sys-${i}`} evt={e} />
        ))}

        {messages.map((m, i) => {
          const me =
            (m as any).isMine === true ||
            (!!currentUsername && m.username === currentUsername);
          return <MessageBubble key={`m-${i}`} me={me} msg={m} />;
        })}

        <div ref={bottomRef} />
      </div>

      {/* input (single-line, fixed height, Enter = send) */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          onSend();
        }}
        style={{
          display: "flex",
          gap: 8,
          padding: 12,
          borderTop: "1px solid #161616",
          background: "#161616",
          alignItems: "center",
        }}
      >
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={
            connected ? "Aa" : "Reconnecting, please wait..."
          }
          disabled={!connected}
          // กำหนดความสูงคงที่ ไม่ให้ปรับ
          style={{
            flex: 1,
            padding: "10px 12px",
            borderRadius: 8,
            border: "1px solid #161616",
            height: 20,
            lineHeight: "20px",
            outline: "none",
          }}
          // ปุ่ม Enter ให้ส่ง message เลย (input เป็น single-line อยู่แล้ว)
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              if (!sendingDisabled) onSend();
            }
          }}
        />
        {/* <button
          type="submit"
          disabled={sendingDisabled}
          style={{
            opacity: sendingDisabled ? 0.6 : 1,
            cursor: sendingDisabled ? "not-allowed" : "pointer",
            padding: "10px 16px",
            borderRadius: 8,
            fontWeight: 600,
          }}
        >
          Send
        </button> */}
      </form>
    </div>
  );
}
